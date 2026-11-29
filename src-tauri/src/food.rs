//! Food from Open Food Facts (free, open database, ODbL; no account or key): search by name and look up a barcode.
//! The name search (search.openfoodfacts.org) gives names and barcodes; the nutrition values per 100 g come from the
//! product pages, fetched side by side for the first hits.

use serde::Serialize;
use serde_json::Value;
use std::time::Duration;

const AGENT: &str = concat!("LifeStudio/", env!("CARGO_PKG_VERSION"), " (Studio family desktop app)");

#[derive(Debug, Default, Clone, PartialEq, Serialize)]
pub struct Per100 {
    pub kcal: f64,
    pub p: f64,
    pub c: f64,
    pub f: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sugar: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub fiber: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub salt: Option<f64>,
}

#[derive(Debug, Default, Clone, PartialEq, Serialize)]
pub struct Food {
    pub code: String,
    pub name: String,
    pub brand: String,
    /// Pack size as printed ("500 g").
    pub quantity: String,
    /// Values per 100 g (or 100 ml); None when the product has none yet.
    pub per100: Option<Per100>,
    /// One serving in grams, when the product says.
    pub serving: Option<f64>,
    pub serving_label: String,
    pub image: String,
}

fn client() -> Result<reqwest::blocking::Client, String> {
    reqwest::blocking::Client::builder().user_agent(AGENT).timeout(Duration::from_secs(15)).build().map_err(|e| e.to_string())
}

fn get_json(c: &reqwest::blocking::Client, url: &str) -> Result<Value, String> {
    let r = c.get(url).send().map_err(|e| if e.is_connect() || e.is_timeout() { "offline".to_string() } else { e.to_string() })?;
    if r.status().as_u16() == 429 { return Err("rate-limit".into()); }
    if r.status().as_u16() == 404 { return Ok(Value::Null); }
    if !r.status().is_success() { return Err(format!("server: {}", r.status())); }
    r.json::<Value>().map_err(|_| "server: not JSON (Open Food Facts is busy — try again)".into())
}

fn enc(s: &str) -> String {
    s.bytes().map(|b| match b {
        b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => (b as char).to_string(),
        b' ' => "+".into(),
        _ => format!("%{b:02X}"),
    }).collect()
}

fn num(v: &Value) -> Option<f64> {
    match v { Value::Number(n) => n.as_f64(), Value::String(s) => s.replace(',', ".").trim().parse().ok(), _ => None }.filter(|x: &f64| x.is_finite() && *x >= 0.0)
}

/// Brands come as "A, B" (product pages) or ["xx:A"] (search).
fn brand_of(v: &Value) -> String {
    let one = |s: &str| s.split_once(':').filter(|(p, _)| p.len() == 2).map(|(_, b)| b).unwrap_or(s).trim().to_string();
    match v {
        Value::String(s) => s.split(',').next().map(one).unwrap_or_default(),
        Value::Array(a) => a.iter().filter_map(Value::as_str).next().map(one).unwrap_or_default(),
        _ => String::new(),
    }
}

fn name_of(p: &Value, lang: &str) -> String {
    [format!("product_name_{lang}"), "product_name".into(), "product_name_en".into(), format!("generic_name_{lang}"), "generic_name".into()]
        .iter().filter_map(|k| p.get(k).and_then(Value::as_str)).map(str::trim).find(|s| !s.is_empty()).unwrap_or("").to_string()
}

pub fn per100_of(n: &Value) -> Option<Per100> {
    let g = |k: &str| n.get(k).and_then(num);
    let kcal = g("energy-kcal_100g").or_else(|| g("energy_100g").map(|kj| kj / 4.184)).or_else(|| g("energy-kj_100g").map(|kj| kj / 4.184))?;
    let r = |v: f64| (v * 10.0).round() / 10.0;
    Some(Per100 {
        kcal: kcal.round(), p: r(g("proteins_100g").unwrap_or(0.0)), c: r(g("carbohydrates_100g").unwrap_or(0.0)), f: r(g("fat_100g").unwrap_or(0.0)),
        sugar: g("sugars_100g").map(r), fiber: g("fiber_100g").map(r), salt: g("salt_100g").map(|v| (v * 100.0).round() / 100.0),
    })
}

/// A product page (`product` of the v2 API) as a food.
pub fn food_of(p: &Value, lang: &str) -> Food {
    Food {
        code: p.get("code").and_then(Value::as_str).unwrap_or("").to_string(),
        name: name_of(p, lang),
        brand: p.get("brands").map(brand_of).unwrap_or_default(),
        quantity: p.get("quantity").and_then(Value::as_str).unwrap_or("").to_string(),
        per100: p.get("nutriments").and_then(per100_of),
        serving: p.get("serving_quantity").and_then(num).filter(|g| *g > 0.0 && *g < 5000.0),
        serving_label: p.get("serving_size").and_then(Value::as_str).unwrap_or("").to_string(),
        image: p.get("image_front_small_url").and_then(Value::as_str).filter(|u| u.starts_with("https://images.openfoodfacts.org/")).unwrap_or("").to_string(),
    }
}

/// The country filter of the search (Lucene syntax of search.openfoodfacts.org). Empty when the query already has one.
fn local_filter(q: &str) -> &'static str {
    if q.contains("countries:") { "" } else { r#"(countries:"en:germany" OR countries:"en:austria" OR countries:"en:switzerland")"# }
}

const FIELDS: &str = "code,product_name,product_name_de,product_name_en,generic_name,generic_name_de,brands,quantity,nutriments,serving_quantity,serving_size,image_front_small_url";

/// One product by its barcode (EAN / UPC). None when Open Food Facts does not know it.
pub fn product(code: &str, lang: &str) -> Result<Option<Food>, String> {
    let code: String = code.chars().filter(char::is_ascii_digit).collect();
    if code.len() < 6 || code.len() > 14 { return Err("barcode".into()); }
    let v = get_json(&client()?, &format!("https://world.openfoodfacts.org/api/v2/product/{code}.json?fields={FIELDS}&lc={lang}"))?;
    if v.get("status").and_then(Value::as_i64) == Some(0) || v.is_null() { return Ok(None); }
    Ok(v.get("product").map(|p| food_of(p, lang)).filter(|f| !f.name.is_empty() || f.per100.is_some()))
}

/// Foods by name: up to 20 hits, the first 10 with their nutrition values.
pub fn search(q: &str, lang: &str) -> Result<Vec<Food>, String> {
    let q = q.trim();
    if q.is_empty() { return Ok(vec![]); }
    if q.chars().all(|c| c.is_ascii_digit()) && q.len() >= 8 { return Ok(product(q, lang)?.into_iter().collect()); }
    // Characters with a meaning in the search syntax would make the server refuse the query.
    let clean: String = q.chars().map(|ch| if "+-&|!(){}[]^\"~*?:\\/".contains(ch) { ' ' } else { ch }).collect();
    let q = clean.split_whitespace().collect::<Vec<_>>().join(" ");
    if q.is_empty() { return Ok(vec![]); }
    let q = q.as_str();
    let c = client()?;
    let find = |query: &str| -> Result<Vec<Food>, String> {
        let v = get_json(&c, &format!("https://search.openfoodfacts.org/search?q={}&page_size=20&langs={lang},en&fields=code,product_name,product_name_{lang},product_name_en,generic_name,brands,quantity", enc(query)))?;
        Ok(v.get("hits").and_then(Value::as_array).map(|a| a.iter().map(|p| food_of(p, lang)).filter(|f| !f.code.is_empty() && !f.name.is_empty()).collect()).unwrap_or_default())
    };
    // German: products sold in Germany / Austria / Switzerland first, the rest of the world after them.
    let mut hits = if lang == "de" { find(&format!("{q} {}", local_filter(q))).unwrap_or_default() } else { vec![] };
    if hits.len() < 10 {
        for f in find(q)? {
            if hits.len() >= 20 { break; }
            if !hits.iter().any(|h| h.code == f.code) { hits.push(f); }
        }
    }
    // Details for the first hits, side by side (a failed one just stays without values; the window asks again on click).
    let codes: Vec<String> = hits.iter().take(10).map(|f| f.code.clone()).collect();
    let details: Vec<Option<Food>> = std::thread::scope(|s| {
        let handles: Vec<_> = codes.iter().map(|code| s.spawn(move || product(code, lang).ok().flatten())).collect();
        handles.into_iter().map(|h| h.join().ok().flatten()).collect()
    });
    for (h, d) in hits.iter_mut().zip(details) {
        if let Some(d) = d {
            let name = if h.name.is_empty() { d.name.clone() } else { h.name.clone() };
            *h = Food { name, ..d };
        }
    }
    Ok(hits)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn reads_products() {
        let p = json!({"code": "4008400401621", "product_name": "Nutella", "product_name_de": "Nutella Nuss-Nougat", "brands": "Ferrero, Nutella",
            "quantity": "450 g", "serving_quantity": "15", "serving_size": "15 g",
            "nutriments": {"energy-kcal_100g": 539, "proteins_100g": 6.3, "carbohydrates_100g": 57.5, "fat_100g": "30,9", "sugars_100g": 56.3, "salt_100g": 0.107}});
        let f = food_of(&p, "de");
        assert_eq!(f.name, "Nutella Nuss-Nougat");
        assert_eq!(f.brand, "Ferrero");
        assert_eq!(f.serving, Some(15.0));
        let n = f.per100.unwrap();
        assert_eq!((n.kcal, n.p, n.c, n.f), (539.0, 6.3, 57.5, 30.9));
        assert_eq!(n.salt, Some(0.11));
        assert_eq!(food_of(&p, "en").name, "Nutella");
        // Only kJ given
        let k = per100_of(&json!({"energy_100g": 1000})).unwrap();
        assert_eq!(k.kcal, 239.0);
        assert!(per100_of(&json!({"proteins_100g": 3})).is_none(), "no energy, no values");
        assert_eq!(brand_of(&json!(["xx:Bauck Mühle"])), "Bauck Mühle");
        assert_eq!(enc("Hafer flocken&ä"), "Hafer+flocken%26%C3%A4");
        assert!(product("12", "de").is_err());
        assert!(local_filter("skyr").contains("en:germany") && local_filter("x countries:a").is_empty());
    }
}
