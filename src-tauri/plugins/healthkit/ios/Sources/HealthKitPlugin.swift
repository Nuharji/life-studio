// Life Studio: Apple Health straight from HealthKit on the iPhone — the same days and workouts the Health export gives
// (health.rs), and writing what was eaten, drunk and weighed back into Health. Called from Rust (src/lib.rs).

import HealthKit
import SwiftRs
import Tauri
import UIKit
import WebKit

struct ReadArgs: Decodable {
  let from: String
  let to: String
}

struct WriteItem: Decodable {
  let id: String?
  let type: String
  let value: Double
  let unit: String
  let date: String
}

struct WriteArgs: Decodable {
  let items: [WriteItem]
}

struct WorkoutOut: Encodable {
  let start: String
  let date: String
  let kind: String
  let minutes: Double
  let kcal: Double?
  let km: Double?
  let source: String
}

struct ReadResult: Encodable {
  let days: [String: [String: Double]]
  let workouts: [WorkoutOut]
}

class HealthKitPlugin: Plugin {
  let store = HKHealthStore()

  /// Day totals: the field in Life Studio's day, the type, the unit. HealthKit's statistics leave out samples that
  /// several sources counted twice (iPhone and Watch), like the Health app does.
  let sums: [(String, HKQuantityTypeIdentifier, HKUnit)] = [
    ("steps", .stepCount, .count()),
    ("activeKcal", .activeEnergyBurned, .kilocalorie()),
    ("distanceKm", .distanceWalkingRunning, .meterUnit(with: .kilo)),
    ("kcalIn", .dietaryEnergyConsumed, .kilocalorie()),
    ("protein", .dietaryProtein, .gram()),
    ("carbs", .dietaryCarbohydrates, .gram()),
    ("fat", .dietaryFatTotal, .gram()),
    ("waterMl", .dietaryWater, .literUnit(with: .milli)),
  ]

  /// What Life Studio writes (the item types of health-out.json).
  let writable: [String: (HKQuantityTypeIdentifier, HKUnit)] = [
    "dietaryEnergy": (.dietaryEnergyConsumed, .kilocalorie()),
    "protein": (.dietaryProtein, .gram()),
    "carbohydrates": (.dietaryCarbohydrates, .gram()),
    "fat": (.dietaryFatTotal, .gram()),
    "water": (.dietaryWater, .literUnit(with: .milli)),
    "weight": (.bodyMass, .gramUnit(with: .kilo)),
  ]

  var readTypes: Set<HKObjectType> {
    var s = Set<HKObjectType>(sums.map { HKQuantityType($0.1) })
    s.insert(HKQuantityType(.bodyMass))
    s.insert(HKQuantityType(.bodyFatPercentage))
    s.insert(HKQuantityType(.restingHeartRate))
    s.insert(HKCategoryType(.sleepAnalysis))
    s.insert(HKObjectType.workoutType())
    return s
  }

  var shareTypes: Set<HKSampleType> { Set(writable.values.map { HKQuantityType($0.0) }) }

  // ---------- Dates: days in the phone's own time zone ----------

  let dayFormat: DateFormatter = {
    let f = DateFormatter()
    f.locale = Locale(identifier: "en_US_POSIX")
    f.calendar = Calendar(identifier: .gregorian)
    f.timeZone = TimeZone.current
    f.dateFormat = "yyyy-MM-dd"
    return f
  }()

  /// "2026-11-29T12:00:00" (local time, as Life Studio writes it).
  let localFormat: DateFormatter = {
    let f = DateFormatter()
    f.locale = Locale(identifier: "en_US_POSIX")
    f.calendar = Calendar(identifier: .gregorian)
    f.timeZone = TimeZone.current
    f.dateFormat = "yyyy-MM-dd'T'HH:mm:ss"
    return f
  }()

  /// "2026-11-29 07:30:00 +0100", like the Health export.
  let exportFormat: DateFormatter = {
    let f = DateFormatter()
    f.locale = Locale(identifier: "en_US_POSIX")
    f.calendar = Calendar(identifier: .gregorian)
    f.timeZone = TimeZone.current
    f.dateFormat = "yyyy-MM-dd HH:mm:ss Z"
    return f
  }()

  func day(_ d: Date) -> String { dayFormat.string(from: d) }

  // ---------- Calls ----------

  @objc public func available(_ invoke: Invoke) {
    invoke.resolve(["available": HKHealthStore.isHealthDataAvailable()])
  }

  @objc public func authorize(_ invoke: Invoke) {
    guard HKHealthStore.isHealthDataAvailable() else {
      invoke.reject("Apple Health is not available on this device")
      return
    }
    store.requestAuthorization(toShare: shareTypes, read: readTypes) { ok, error in
      if let error = error {
        invoke.reject(error.localizedDescription)
      } else {
        invoke.resolve(["granted": ok])
      }
    }
  }

  @objc public func readDays(_ invoke: Invoke) throws {
    let args = try invoke.parseArgs(ReadArgs.self)
    guard let from = dayFormat.date(from: args.from), let to = dayFormat.date(from: args.to) else {
      invoke.reject("dates must look like 2026-11-30")
      return
    }
    let cal = Calendar.current
    let start = cal.startOfDay(for: from)
    let end = cal.date(byAdding: .day, value: 1, to: cal.startOfDay(for: to))!
    let range = HKQuery.predicateForSamples(withStart: start, end: end, options: [])

    let lock = NSLock()
    var days: [String: [String: Double]] = [:]
    var workouts: [WorkoutOut] = []
    var failure: String? = nil
    func put(_ date: String, _ key: String, _ value: Double) {
      lock.lock()
      days[date, default: [:]][key] = value
      lock.unlock()
    }
    func fail(_ e: Error?) {
      guard let e = e else { return }
      // No data of a kind (or no permission to read it) is not an error worth stopping for.
      if let hk = e as? HKError, hk.code == .errorNoData { return }
      lock.lock()
      if failure == nil { failure = e.localizedDescription }
      lock.unlock()
    }

    let group = DispatchGroup()

    // Totals per day.
    let daily = DateComponents(day: 1)
    var stats = sums.map { ($0.0, $0.1, $0.2, HKStatisticsOptions.cumulativeSum) }
    stats.append(("restingHr", .restingHeartRate, HKUnit.count().unitDivided(by: .minute()), .discreteAverage))
    for (key, id, unit, options) in stats {
      group.enter()
      let q = HKStatisticsCollectionQuery(
        quantityType: HKQuantityType(id), quantitySamplePredicate: range, options: options,
        anchorDate: start, intervalComponents: daily)
      q.initialResultsHandler = { _, results, error in
        fail(error)
        results?.enumerateStatistics(from: start, to: end) { s, _ in
          let q = options == .discreteAverage ? s.averageQuantity() : s.sumQuantity()
          if let q = q { put(self.day(s.startDate), key, q.doubleValue(for: unit)) }
        }
        group.leave()
      }
      store.execute(q)
    }

    // The last weight and body fat of each day.
    let oldestFirst = [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)]
    for (key, id, unit, scale) in [
      ("weightKg", HKQuantityTypeIdentifier.bodyMass, HKUnit.gramUnit(with: .kilo), 1.0),
      ("bodyFat", .bodyFatPercentage, .percent(), 100.0),
    ] {
      group.enter()
      let q = HKSampleQuery(sampleType: HKQuantityType(id), predicate: range, limit: HKObjectQueryNoLimit,
                            sortDescriptors: oldestFirst) { _, samples, error in
        fail(error)
        for case let s as HKQuantitySample in samples ?? [] {
          put(self.day(s.startDate), key, (s.quantity.doubleValue(for: unit) * scale * 100).rounded() / 100)
        }
        group.leave()
      }
      store.execute(q)
    }

    // Sleep: time asleep in the night that ended on the day; overlapping samples (iPhone and Watch) count once.
    group.enter()
    let nightStart = cal.date(byAdding: .hour, value: -12, to: start)!
    let sleepRange = HKQuery.predicateForSamples(withStart: nightStart, end: end, options: [])
    let asleep = HKCategoryValueSleepAnalysis.allAsleepValues.map { $0.rawValue }
    let sq = HKSampleQuery(sampleType: HKCategoryType(.sleepAnalysis), predicate: sleepRange, limit: HKObjectQueryNoLimit,
                           sortDescriptors: oldestFirst) { _, samples, error in
      fail(error)
      var spans: [String: [(Date, Date)]] = [:]
      for case let s as HKCategorySample in samples ?? [] where asleep.contains(s.value) {
        if s.endDate < start || s.endDate > end { continue }
        spans[self.day(s.endDate), default: []].append((s.startDate, s.endDate))
      }
      for (d, list) in spans {
        var total: TimeInterval = 0
        var cur: (Date, Date)? = nil
        for span in list.sorted(by: { $0.0 < $1.0 }) {
          if let c = cur, span.0 <= c.1 {
            cur = (c.0, max(c.1, span.1))
          } else {
            if let c = cur { total += c.1.timeIntervalSince(c.0) }
            cur = span
          }
        }
        if let c = cur { total += c.1.timeIntervalSince(c.0) }
        if total > 0 { put(d, "sleepH", (total / 360).rounded() / 10) }
      }
      group.leave()
    }
    store.execute(sq)

    // Workouts.
    group.enter()
    let wq = HKSampleQuery(sampleType: HKObjectType.workoutType(), predicate: range, limit: HKObjectQueryNoLimit,
                           sortDescriptors: oldestFirst) { _, samples, error in
      fail(error)
      var list: [WorkoutOut] = []
      for case let w as HKWorkout in samples ?? [] {
        let kcal = w.statistics(for: HKQuantityType(.activeEnergyBurned))?.sumQuantity()?.doubleValue(for: .kilocalorie())
        let km = w.totalDistance?.doubleValue(for: .meterUnit(with: .kilo))
        list.append(WorkoutOut(
          start: self.exportFormat.string(from: w.startDate), date: self.day(w.startDate),
          kind: HealthKitPlugin.kind(w.workoutActivityType), minutes: (w.duration / 6).rounded() / 10,
          kcal: kcal.map { $0.rounded() }, km: km.map { ($0 * 100).rounded() / 100 },
          source: w.sourceRevision.source.name))
      }
      lock.lock()
      workouts = list
      lock.unlock()
      group.leave()
    }
    store.execute(wq)

    group.notify(queue: .global()) {
      if days.isEmpty && workouts.isEmpty, let failure = failure {
        invoke.reject(failure)
        return
      }
      invoke.resolve(ReadResult(days: days, workouts: workouts))
    }
  }

  @objc public func write(_ invoke: Invoke) throws {
    let args = try invoke.parseArgs(WriteArgs.self)
    var samples: [HKQuantitySample] = []
    for item in args.items {
      guard let target = writable[item.type], let at = localFormat.date(from: item.date) else { continue }
      let value = item.type == "water" && item.unit.lowercased() == "l" ? item.value * 1000 : item.value
      var meta: [String: Any] = [:]
      if let key = item.id, !key.isEmpty {
        // The same id replaces the earlier sample instead of adding a second one.
        meta[HKMetadataKeySyncIdentifier] = "lifestudio-" + key
        meta[HKMetadataKeySyncVersion] = Int(Date().timeIntervalSince1970)
      }
      samples.append(HKQuantitySample(
        type: HKQuantityType(target.0), quantity: HKQuantity(unit: target.1, doubleValue: value), start: at, end: at,
        metadata: meta.isEmpty ? nil : meta))
    }
    if samples.isEmpty {
      invoke.resolve(["written": 0])
      return
    }
    store.save(samples) { ok, error in
      if let error = error {
        invoke.reject(error.localizedDescription)
      } else {
        invoke.resolve(["written": ok ? samples.count : 0])
      }
    }
  }

  /// The activity's name as in the Health export, without "HKWorkoutActivityType".
  static func kind(_ t: HKWorkoutActivityType) -> String {
    switch t {
    case .running: return "Running"
    case .walking: return "Walking"
    case .cycling: return "Cycling"
    case .swimming: return "Swimming"
    case .hiking: return "Hiking"
    case .yoga: return "Yoga"
    case .rowing: return "Rowing"
    case .elliptical: return "Elliptical"
    case .traditionalStrengthTraining: return "TraditionalStrengthTraining"
    case .functionalStrengthTraining: return "FunctionalStrengthTraining"
    case .highIntensityIntervalTraining: return "HighIntensityIntervalTraining"
    case .coreTraining: return "CoreTraining"
    case .socialDance, .cardioDance: return "Dance"
    case .soccer: return "Soccer"
    case .tennis: return "Tennis"
    case .pilates: return "Pilates"
    case .stairClimbing: return "StairClimbing"
    case .crossTraining: return "CrossTraining"
    case .mixedCardio: return "MixedCardio"
    case .flexibility: return "Flexibility"
    case .cooldown: return "Cooldown"
    case .basketball: return "Basketball"
    case .climbing: return "Climbing"
    case .boxing: return "Boxing"
    case .martialArts: return "MartialArts"
    case .golf: return "Golf"
    case .badminton: return "Badminton"
    case .tableTennis: return "TableTennis"
    case .volleyball: return "Volleyball"
    case .handball: return "Handball"
    case .skatingSports: return "SkatingSports"
    case .downhillSkiing: return "DownhillSkiing"
    case .crossCountrySkiing: return "CrossCountrySkiing"
    case .snowboarding: return "Snowboarding"
    case .paddleSports: return "PaddleSports"
    case .surfingSports: return "SurfingSports"
    case .mindAndBody: return "MindAndBody"
    case .jumpRope: return "JumpRope"
    case .stepTraining: return "StepTraining"
    case .wheelchairRunPace: return "WheelchairRunPace"
    case .wheelchairWalkPace: return "WheelchairWalkPace"
    default: return "Other"
    }
  }
}

@_cdecl("init_plugin_healthkit")
func initPlugin() -> Plugin {
  return HealthKitPlugin()
}
