/* Life Studio — built-in data: common foods (values per 100 g, carbohydrates as on EU labels, i.e. without fiber; rounded
   averages from food tables — the packs you buy may differ a little) and the exercise library with the muscles each one
   trains. Everything else (Open Food Facts, own foods, own exercises) comes in at run time. */
'use strict';

/* [id, German, English, kcal, protein, carbs, fat, [portion German, English, grams] | null, category] */
const FOOD_ROWS = [
  // Grains, bread, sides
  ['oats', 'Haferflocken', 'Rolled oats', 372, 13.5, 58.7, 7, ['Portion', 'Serving', 40], 'grain'],
  ['wholegrainbread', 'Vollkornbrot', 'Wholegrain bread', 215, 7, 38, 1.5, ['Scheibe', 'Slice', 50], 'grain'],
  ['toast', 'Toastbrot', 'White toast', 265, 8, 49, 3.5, ['Scheibe', 'Slice', 25], 'grain'],
  ['roll', 'Brötchen', 'Bread roll', 270, 9, 53, 1.5, ['Stück', 'Piece', 55], 'grain'],
  ['croissant', 'Croissant', 'Croissant', 406, 8.2, 45, 21, ['Stück', 'Piece', 60], 'grain'],
  ['muesli', 'Müsli', 'Muesli', 365, 9.5, 62, 6.5, ['Portion', 'Serving', 50], 'grain'],
  ['cornflakes', 'Cornflakes', 'Cornflakes', 365, 7.5, 84, 0.9, ['Portion', 'Serving', 30], 'grain'],
  ['ricecooked', 'Reis, gekocht', 'Rice, cooked', 130, 2.7, 28, 0.3, ['Portion', 'Serving', 150], 'grain'],
  ['riceraw', 'Reis, roh', 'Rice, uncooked', 350, 7, 78, 0.6, ['Portion', 'Serving', 60], 'grain'],
  ['pastacooked', 'Nudeln, gekocht', 'Pasta, cooked', 150, 5.5, 30, 0.9, ['Teller', 'Plate', 200], 'grain'],
  ['pastaraw', 'Nudeln, roh', 'Pasta, uncooked', 355, 12.5, 71, 1.5, ['Portion', 'Serving', 80], 'grain'],
  ['potato', 'Kartoffeln, gekocht', 'Potatoes, boiled', 72, 2, 15, 0.1, ['Stück', 'Piece', 80], 'grain'],
  ['sweetpotato', 'Süßkartoffel', 'Sweet potato', 86, 1.6, 20, 0.1, ['Stück', 'Piece', 200], 'grain'],
  ['fries', 'Pommes frites', 'French fries', 312, 3.4, 41, 15, ['Portion', 'Serving', 150], 'grain'],
  ['quinoa', 'Quinoa, gekocht', 'Quinoa, cooked', 120, 4.4, 21, 1.9, ['Portion', 'Serving', 150], 'grain'],
  ['couscous', 'Couscous, gekocht', 'Couscous, cooked', 112, 3.8, 23, 0.2, ['Portion', 'Serving', 150], 'grain'],
  ['bulgur', 'Bulgur, gekocht', 'Bulgur, cooked', 83, 3.1, 19, 0.2, ['Portion', 'Serving', 150], 'grain'],
  ['wrap', 'Weizen-Tortilla (Wrap)', 'Wheat tortilla (wrap)', 310, 8.5, 52, 7.5, ['Stück', 'Piece', 60], 'grain'],
  ['ricecake', 'Reiswaffel', 'Rice cake', 387, 8, 81, 2.8, ['Stück', 'Piece', 8], 'grain'],
  // Dairy, eggs
  ['egg', 'Ei', 'Egg', 155, 13, 1.1, 11, ['Stück (M)', 'Piece (M)', 55], 'dairy'],
  ['scrambled', 'Rührei', 'Scrambled eggs', 150, 10, 1.5, 11.5, ['Portion', 'Serving', 120], 'dairy'],
  ['milk15', 'Milch 1,5 %', 'Milk 1.5 %', 47, 3.4, 4.8, 1.5, ['Glas', 'Glass', 200], 'dairy'],
  ['milk35', 'Vollmilch 3,5 %', 'Whole milk 3.5 %', 64, 3.3, 4.8, 3.5, ['Glas', 'Glass', 200], 'dairy'],
  ['oatdrink', 'Haferdrink', 'Oat drink', 46, 0.5, 6.8, 1.5, ['Glas', 'Glass', 200], 'dairy'],
  ['yogurt', 'Naturjoghurt 3,5 %', 'Plain yogurt 3.5 %', 61, 3.5, 4, 3.5, ['Becher', 'Cup', 150], 'dairy'],
  ['greekyogurt', 'Griechischer Joghurt 10 %', 'Greek yogurt 10 %', 120, 3.8, 3.5, 10, ['Becher', 'Cup', 150], 'dairy'],
  ['skyr', 'Skyr', 'Skyr', 63, 11, 4, 0.2, ['Becher', 'Cup', 150], 'dairy'],
  ['quark', 'Magerquark', 'Low-fat quark', 67, 12, 4, 0.3, ['Becher', 'Tub', 250], 'dairy'],
  ['cottage', 'Körniger Frischkäse', 'Cottage cheese', 98, 12.3, 2.9, 4.3, ['Becher', 'Tub', 200], 'dairy'],
  ['gouda', 'Gouda', 'Gouda', 365, 24, 0, 29, ['Scheibe', 'Slice', 25], 'dairy'],
  ['mozzarella', 'Mozzarella', 'Mozzarella', 250, 18, 1, 19.5, ['Kugel', 'Ball', 125], 'dairy'],
  ['feta', 'Feta', 'Feta', 264, 14, 4, 21, ['Portion', 'Serving', 50], 'dairy'],
  ['parmesan', 'Parmesan', 'Parmesan', 392, 36, 0, 26, ['EL gerieben', 'Tbsp grated', 10], 'dairy'],
  ['creamcheese', 'Frischkäse', 'Cream cheese', 245, 5.6, 3.2, 23, ['Portion', 'Serving', 30], 'dairy'],
  ['butter', 'Butter', 'Butter', 741, 0.7, 0.6, 83, ['TL', 'Tsp', 5], 'fat'],
  ['cream', 'Schlagsahne 30 %', 'Whipping cream 30 %', 292, 2.4, 3.2, 30, ['EL', 'Tbsp', 15], 'dairy'],
  ['whey', 'Proteinpulver (Whey)', 'Protein powder (whey)', 380, 78, 7, 5, ['Messlöffel', 'Scoop', 30], 'dairy'],
  // Meat, fish, protein
  ['chickenraw', 'Hähnchenbrust, roh', 'Chicken breast, raw', 108, 23.5, 0, 1.3, ['Stück', 'Piece', 150], 'meat'],
  ['chickencooked', 'Hähnchenbrust, gebraten', 'Chicken breast, cooked', 165, 31, 0, 3.6, ['Stück', 'Piece', 120], 'meat'],
  ['turkey', 'Putenbrust, roh', 'Turkey breast, raw', 105, 24, 0, 1, ['Stück', 'Piece', 150], 'meat'],
  ['mince', 'Hackfleisch gemischt', 'Mixed minced meat', 260, 18, 0, 21, ['Portion', 'Serving', 125], 'meat'],
  ['steak', 'Rindersteak, roh', 'Beef steak, raw', 135, 22, 0, 5, ['Stück', 'Piece', 200], 'meat'],
  ['pork', 'Schweineschnitzel, roh', 'Pork escalope, raw', 106, 22, 0, 2, ['Stück', 'Piece', 150], 'meat'],
  ['ham', 'Kochschinken', 'Cooked ham', 120, 20, 1, 4, ['Scheibe', 'Slice', 20], 'meat'],
  ['salami', 'Salami', 'Salami', 390, 22, 1, 33, ['Scheibe', 'Slice', 10], 'meat'],
  ['sausage', 'Wiener Würstchen', 'Frankfurter sausage', 270, 13, 1, 24, ['Stück', 'Piece', 50], 'meat'],
  ['bratwurst', 'Bratwurst', 'Bratwurst', 300, 14, 1, 27, ['Stück', 'Piece', 100], 'meat'],
  ['salmon', 'Lachs, roh', 'Salmon, raw', 208, 20, 0, 13, ['Filet', 'Fillet', 125], 'meat'],
  ['tuna', 'Thunfisch (Dose, eigener Saft)', 'Tuna (canned in water)', 110, 25, 0, 1, ['Dose', 'Can', 150], 'meat'],
  ['shrimp', 'Garnelen', 'Shrimp', 80, 18, 0.5, 0.6, ['Portion', 'Serving', 100], 'meat'],
  ['tofu', 'Tofu natur', 'Tofu, plain', 130, 14, 1.5, 8, ['Portion', 'Serving', 100], 'meat'],
  // Legumes, nuts, seeds
  ['kidney', 'Kidneybohnen (Dose)', 'Kidney beans (canned)', 95, 7, 14, 0.5, ['Portion', 'Serving', 125], 'legume'],
  ['chickpeas', 'Kichererbsen (Dose)', 'Chickpeas (canned)', 120, 7, 16, 2.5, ['Portion', 'Serving', 125], 'legume'],
  ['lentils', 'Linsen, gekocht', 'Lentils, cooked', 116, 9, 20, 0.4, ['Portion', 'Serving', 150], 'legume'],
  ['hummus', 'Hummus', 'Hummus', 280, 7, 12, 22, ['Portion', 'Serving', 50], 'legume'],
  ['falafel', 'Falafel', 'Falafel', 333, 13, 31, 18, ['Stück', 'Piece', 20], 'legume'],
  ['peanutbutter', 'Erdnussbutter', 'Peanut butter', 600, 25, 14, 50, ['EL', 'Tbsp', 15], 'nuts'],
  ['almonds', 'Mandeln', 'Almonds', 600, 24, 5.7, 53, ['Handvoll', 'Handful', 30], 'nuts'],
  ['walnuts', 'Walnüsse', 'Walnuts', 690, 15, 7, 65, ['Handvoll', 'Handful', 30], 'nuts'],
  ['cashews', 'Cashews', 'Cashews', 580, 18, 30, 44, ['Handvoll', 'Handful', 30], 'nuts'],
  ['peanuts', 'Erdnüsse, geröstet', 'Peanuts, roasted', 600, 26, 9, 50, ['Handvoll', 'Handful', 30], 'nuts'],
  ['chia', 'Chiasamen', 'Chia seeds', 486, 17, 8, 31, ['EL', 'Tbsp', 12], 'nuts'],
  ['linseed', 'Leinsamen', 'Linseed', 534, 18, 1.6, 42, ['EL', 'Tbsp', 10], 'nuts'],
  // Fruit
  ['apple', 'Apfel', 'Apple', 52, 0.3, 11.4, 0.2, ['Stück', 'Piece', 150], 'fruit'],
  ['banana', 'Banane', 'Banana', 93, 1.1, 20, 0.2, ['Stück', 'Piece', 120], 'fruit'],
  ['orange', 'Orange', 'Orange', 47, 1, 9, 0.2, ['Stück', 'Piece', 150], 'fruit'],
  ['strawberries', 'Erdbeeren', 'Strawberries', 32, 0.7, 5.5, 0.4, ['Schale', 'Bowl', 150], 'fruit'],
  ['blueberries', 'Heidelbeeren', 'Blueberries', 44, 0.6, 7.4, 0.6, ['Schale', 'Bowl', 125], 'fruit'],
  ['grapes', 'Weintrauben', 'Grapes', 70, 0.7, 16, 0.3, ['Portion', 'Serving', 100], 'fruit'],
  ['mango', 'Mango', 'Mango', 60, 0.6, 13, 0.4, ['Portion', 'Serving', 150], 'fruit'],
  ['kiwi', 'Kiwi', 'Kiwi', 51, 1, 9, 0.6, ['Stück', 'Piece', 75], 'fruit'],
  ['pear', 'Birne', 'Pear', 55, 0.5, 12, 0.3, ['Stück', 'Piece', 150], 'fruit'],
  ['pineapple', 'Ananas', 'Pineapple', 55, 0.5, 12, 0.2, ['Portion', 'Serving', 150], 'fruit'],
  ['avocado', 'Avocado', 'Avocado', 160, 2, 1.9, 15, ['halbe', 'Half', 75], 'fruit'],
  ['dates', 'Datteln, getrocknet', 'Dates, dried', 282, 2.5, 64, 0.4, ['Stück', 'Piece', 8], 'fruit'],
  ['raisins', 'Rosinen', 'Raisins', 300, 3, 69, 0.5, ['Portion', 'Serving', 30], 'fruit'],
  // Vegetables
  ['tomato', 'Tomate', 'Tomato', 18, 0.9, 2.6, 0.2, ['Stück', 'Piece', 100], 'veg'],
  ['cucumber', 'Gurke', 'Cucumber', 12, 0.6, 1.8, 0.2, ['Portion', 'Serving', 100], 'veg'],
  ['pepper', 'Paprika, rot', 'Red bell pepper', 27, 1, 4.5, 0.3, ['Stück', 'Piece', 150], 'veg'],
  ['broccoli', 'Brokkoli', 'Broccoli', 34, 2.8, 4, 0.4, ['Portion', 'Serving', 150], 'veg'],
  ['carrot', 'Karotte', 'Carrot', 36, 0.9, 7, 0.2, ['Stück', 'Piece', 80], 'veg'],
  ['lettuce', 'Blattsalat', 'Lettuce', 14, 1.2, 1.1, 0.2, ['Portion', 'Serving', 50], 'veg'],
  ['spinach', 'Spinat', 'Spinach', 23, 2.9, 1.4, 0.4, ['Portion', 'Serving', 100], 'veg'],
  ['zucchini', 'Zucchini', 'Courgette', 18, 1.6, 2, 0.4, ['halbe', 'Half', 200], 'veg'],
  ['onion', 'Zwiebel', 'Onion', 36, 1.1, 7.5, 0.1, ['Stück', 'Piece', 80], 'veg'],
  ['mushrooms', 'Champignons', 'Mushrooms', 20, 3, 0.6, 0.3, ['Portion', 'Serving', 100], 'veg'],
  ['corn', 'Mais (Dose)', 'Sweetcorn (canned)', 80, 2.6, 15, 1.2, ['Portion', 'Serving', 70], 'veg'],
  ['peas', 'Erbsen (TK)', 'Peas (frozen)', 75, 5.5, 11, 0.4, ['Portion', 'Serving', 100], 'veg'],
  ['soup', 'Gemüsesuppe', 'Vegetable soup', 35, 1.5, 5, 1, ['Teller', 'Bowl', 300], 'veg'],
  // Fats, spreads, sauces
  ['oliveoil', 'Olivenöl', 'Olive oil', 884, 0, 0, 100, ['EL', 'Tbsp', 10], 'fat'],
  ['rapeoil', 'Rapsöl', 'Rapeseed oil', 884, 0, 0, 100, ['EL', 'Tbsp', 10], 'fat'],
  ['honey', 'Honig', 'Honey', 304, 0.3, 82, 0, ['TL', 'Tsp', 10], 'sweet'],
  ['sugar', 'Zucker', 'Sugar', 400, 0, 100, 0, ['TL', 'Tsp', 5], 'sweet'],
  ['jam', 'Konfitüre', 'Jam', 250, 0.4, 60, 0.1, ['EL', 'Tbsp', 20], 'sweet'],
  ['nutspread', 'Nuss-Nougat-Creme', 'Hazelnut cocoa spread', 539, 6.3, 57.5, 30.9, ['EL', 'Tbsp', 15], 'sweet'],
  ['ketchup', 'Ketchup', 'Ketchup', 100, 1.2, 23, 0.1, ['EL', 'Tbsp', 15], 'fat'],
  ['mayo', 'Mayonnaise', 'Mayonnaise', 690, 1, 1.5, 75, ['EL', 'Tbsp', 15], 'fat'],
  ['pesto', 'Pesto', 'Pesto', 430, 5, 6, 43, ['EL', 'Tbsp', 15], 'fat'],
  // Sweets, snacks
  ['milkchoc', 'Vollmilchschokolade', 'Milk chocolate', 535, 7.5, 56, 30, ['4 Stücke', '4 squares', 25], 'sweet'],
  ['darkchoc', 'Zartbitterschokolade 70 %', 'Dark chocolate 70 %', 580, 9, 34, 43, ['4 Stücke', '4 squares', 25], 'sweet'],
  ['gummies', 'Fruchtgummi', 'Gummy candy', 343, 6.9, 77, 0.1, ['Handvoll', 'Handful', 25], 'sweet'],
  ['chips', 'Kartoffelchips', 'Potato crisps', 536, 6.5, 50, 33, ['Portion', 'Serving', 30], 'sweet'],
  ['proteinbar', 'Proteinriegel', 'Protein bar', 364, 32, 32, 12, ['Riegel', 'Bar', 60], 'sweet'],
  ['cerealbar', 'Müsliriegel', 'Cereal bar', 420, 6, 64, 15, ['Riegel', 'Bar', 25], 'sweet'],
  ['cake', 'Rührkuchen', 'Pound cake', 380, 5.5, 50, 17, ['Stück', 'Slice', 70], 'sweet'],
  ['icecream', 'Vanilleeis', 'Vanilla ice cream', 200, 3.5, 23, 11, ['Kugel', 'Scoop', 60], 'sweet'],
  // Drinks
  ['oj', 'Orangensaft', 'Orange juice', 43, 0.7, 9, 0.2, ['Glas', 'Glass', 200], 'drink'],
  ['cola', 'Cola', 'Cola', 42, 0, 10.6, 0, ['Dose', 'Can', 330], 'drink'],
  ['colazero', 'Cola Zero', 'Cola zero', 0.3, 0, 0, 0, ['Dose', 'Can', 330], 'drink'],
  ['beer', 'Bier', 'Beer', 43, 0.5, 3.6, 0, ['Flasche', 'Bottle', 500], 'drink'],
  ['wine', 'Rotwein', 'Red wine', 85, 0.1, 2.6, 0, ['Glas', 'Glass', 200], 'drink'],
  ['coffee', 'Kaffee, schwarz', 'Coffee, black', 2, 0.1, 0.3, 0, ['Tasse', 'Cup', 200], 'drink'],
  ['cappuccino', 'Cappuccino', 'Cappuccino', 40, 2.2, 3, 2, ['Tasse', 'Cup', 200], 'drink'],
  ['latte', 'Latte macchiato', 'Latte', 52, 2.9, 4, 2.6, ['Glas', 'Glass', 300], 'drink'],
  ['smoothie', 'Smoothie', 'Smoothie', 55, 0.6, 12, 0.3, ['Flasche', 'Bottle', 250], 'drink'],
  // Dishes
  ['pizza', 'Pizza Margherita', 'Pizza margherita', 250, 10, 31, 9, ['Pizza', 'Pizza', 330], 'dish'],
  ['doner', 'Döner Kebab', 'Doner kebab', 215, 11, 22, 9, ['Stück', 'Piece', 350], 'dish'],
  ['burger', 'Cheeseburger', 'Cheeseburger', 263, 13, 28, 11, ['Stück', 'Piece', 120], 'dish'],
  ['bolognese', 'Spaghetti Bolognese', 'Spaghetti bolognese', 140, 7, 18, 4.5, ['Teller', 'Plate', 400], 'dish'],
  ['lasagna', 'Lasagne', 'Lasagne', 150, 8, 13, 7, ['Portion', 'Serving', 350], 'dish'],
  ['currywurst', 'Currywurst mit Soße', 'Currywurst with sauce', 230, 9, 10, 17, ['Portion', 'Serving', 200], 'dish'],
  ['sushi', 'Sushi (Maki)', 'Sushi (maki)', 140, 4.5, 28, 1, ['6 Stück', '6 pieces', 150], 'dish'],
  ['potatosalad', 'Kartoffelsalat', 'Potato salad', 145, 1.8, 13, 9.5, ['Portion', 'Serving', 200], 'dish']
];
const FOODS = FOOD_ROWS.map(([id, de, en, kcal, p, c, f, por, cat]) =>
  ({id, de, en, cat, per100: {kcal, p, c, f}, portion: por ? {de: por[0], en: por[1], g: por[2]} : null}));

/* Muscles, the way the body map shows them. */
const MUSCLES = ['chest', 'back', 'traps', 'shoulders', 'biceps', 'triceps', 'forearms', 'abs', 'lowerBack', 'glutes', 'quads', 'hamstrings', 'calves'];

/* Kinds of exercise: wr = weight × reps, bw = body weight × reps (extra weight optional), t = time (s), c = cardio
   (minutes and km). [id, German, English, kind, equipment, primary muscles, secondary muscles] */
const EX_ROWS = [
  // Chest
  ['bench', 'Bankdrücken (Langhantel)', 'Bench press (barbell)', 'wr', 'barbell', ['chest'], ['triceps', 'shoulders']],
  ['inclinebench', 'Schrägbankdrücken (Langhantel)', 'Incline bench press (barbell)', 'wr', 'barbell', ['chest'], ['shoulders', 'triceps']],
  ['dbbench', 'Bankdrücken (Kurzhantel)', 'Bench press (dumbbell)', 'wr', 'dumbbell', ['chest'], ['triceps', 'shoulders']],
  ['dbincline', 'Schrägbankdrücken (Kurzhantel)', 'Incline press (dumbbell)', 'wr', 'dumbbell', ['chest'], ['shoulders', 'triceps']],
  ['dbfly', 'Fliegende (Kurzhantel)', 'Chest fly (dumbbell)', 'wr', 'dumbbell', ['chest'], ['shoulders']],
  ['cablefly', 'Cable Crossover', 'Cable crossover', 'wr', 'cable', ['chest'], ['shoulders']],
  ['chestpress', 'Brustpresse (Maschine)', 'Chest press (machine)', 'wr', 'machine', ['chest'], ['triceps', 'shoulders']],
  ['pushup', 'Liegestütze', 'Push-ups', 'bw', 'bodyweight', ['chest'], ['triceps', 'shoulders', 'abs']],
  ['dips', 'Dips', 'Dips', 'bw', 'bodyweight', ['chest', 'triceps'], ['shoulders']],
  // Back
  ['deadlift', 'Kreuzheben', 'Deadlift', 'wr', 'barbell', ['lowerBack', 'glutes', 'hamstrings'], ['back', 'traps', 'forearms', 'quads']],
  ['pullup', 'Klimmzüge', 'Pull-ups', 'bw', 'bodyweight', ['back'], ['biceps', 'forearms', 'shoulders']],
  ['chinup', 'Klimmzüge (Untergriff)', 'Chin-ups', 'bw', 'bodyweight', ['back', 'biceps'], ['forearms']],
  ['latpulldown', 'Latziehen', 'Lat pulldown', 'wr', 'cable', ['back'], ['biceps', 'shoulders']],
  ['bbrow', 'Rudern (Langhantel)', 'Bent-over row (barbell)', 'wr', 'barbell', ['back'], ['biceps', 'shoulders', 'lowerBack', 'traps']],
  ['dbrow', 'Rudern einarmig (Kurzhantel)', 'One-arm row (dumbbell)', 'wr', 'dumbbell', ['back'], ['biceps', 'shoulders']],
  ['cablerow', 'Rudern am Kabel (sitzend)', 'Seated cable row', 'wr', 'cable', ['back'], ['biceps', 'traps', 'shoulders']],
  ['machinerow', 'Rudern (Maschine)', 'Row (machine)', 'wr', 'machine', ['back'], ['biceps', 'traps']],
  ['facepull', 'Face Pulls', 'Face pulls', 'wr', 'cable', ['shoulders'], ['traps', 'back']],
  ['shrug', 'Shrugs (Kurzhantel)', 'Shrugs (dumbbell)', 'wr', 'dumbbell', ['traps'], ['forearms']],
  ['hyperext', 'Hyperextensions', 'Back extensions', 'bw', 'bodyweight', ['lowerBack'], ['glutes', 'hamstrings']],
  // Shoulders
  ['ohp', 'Schulterdrücken (Langhantel)', 'Overhead press (barbell)', 'wr', 'barbell', ['shoulders'], ['triceps', 'traps']],
  ['dbpress', 'Schulterdrücken (Kurzhantel)', 'Shoulder press (dumbbell)', 'wr', 'dumbbell', ['shoulders'], ['triceps']],
  ['arnold', 'Arnold Press', 'Arnold press', 'wr', 'dumbbell', ['shoulders'], ['triceps']],
  ['lateral', 'Seitheben', 'Lateral raise', 'wr', 'dumbbell', ['shoulders'], ['traps']],
  ['frontraise', 'Frontheben', 'Front raise', 'wr', 'dumbbell', ['shoulders'], ['chest']],
  ['reversefly', 'Reverse Flys', 'Reverse fly', 'wr', 'dumbbell', ['shoulders'], ['back', 'traps']],
  // Arms
  ['bbcurl', 'Bizepscurls (Langhantel)', 'Biceps curl (barbell)', 'wr', 'barbell', ['biceps'], ['forearms']],
  ['dbcurl', 'Bizepscurls (Kurzhantel)', 'Biceps curl (dumbbell)', 'wr', 'dumbbell', ['biceps'], ['forearms']],
  ['hammer', 'Hammercurls', 'Hammer curl', 'wr', 'dumbbell', ['biceps', 'forearms'], []],
  ['preacher', 'Scottcurls', 'Preacher curl', 'wr', 'machine', ['biceps'], ['forearms']],
  ['cablecurl', 'Bizepscurls am Kabel', 'Cable curl', 'wr', 'cable', ['biceps'], ['forearms']],
  ['pushdown', 'Trizepsdrücken am Kabel', 'Triceps pushdown', 'wr', 'cable', ['triceps'], []],
  ['skullcrusher', 'Stirndrücken (French Press)', 'Skull crusher', 'wr', 'barbell', ['triceps'], []],
  ['ohtriceps', 'Trizepsstrecken über Kopf', 'Overhead triceps extension', 'wr', 'dumbbell', ['triceps'], []],
  ['closegrip', 'Enges Bankdrücken', 'Close-grip bench press', 'wr', 'barbell', ['triceps'], ['chest', 'shoulders']],
  ['wristcurl', 'Unterarmcurls', 'Wrist curl', 'wr', 'dumbbell', ['forearms'], []],
  // Legs
  ['squat', 'Kniebeuge (Langhantel)', 'Squat (barbell)', 'wr', 'barbell', ['quads', 'glutes'], ['hamstrings', 'lowerBack', 'abs']],
  ['frontsquat', 'Frontkniebeuge', 'Front squat', 'wr', 'barbell', ['quads'], ['glutes', 'abs']],
  ['gobletsquat', 'Goblet Squat', 'Goblet squat', 'wr', 'kettlebell', ['quads', 'glutes'], ['abs']],
  ['legpress', 'Beinpresse', 'Leg press', 'wr', 'machine', ['quads', 'glutes'], ['hamstrings']],
  ['lunge', 'Ausfallschritte', 'Lunges', 'wr', 'dumbbell', ['quads', 'glutes'], ['hamstrings']],
  ['splitsquat', 'Bulgarian Split Squat', 'Bulgarian split squat', 'wr', 'dumbbell', ['quads', 'glutes'], ['hamstrings']],
  ['rdl', 'Rumänisches Kreuzheben', 'Romanian deadlift', 'wr', 'barbell', ['hamstrings', 'glutes'], ['lowerBack']],
  ['legcurl', 'Beinbeuger (Maschine)', 'Leg curl (machine)', 'wr', 'machine', ['hamstrings'], ['calves']],
  ['legext', 'Beinstrecker (Maschine)', 'Leg extension (machine)', 'wr', 'machine', ['quads'], []],
  ['hipthrust', 'Hip Thrust', 'Hip thrust', 'wr', 'barbell', ['glutes'], ['hamstrings']],
  ['calfraise', 'Wadenheben stehend', 'Standing calf raise', 'wr', 'machine', ['calves'], []],
  ['seatedcalf', 'Wadenheben sitzend', 'Seated calf raise', 'wr', 'machine', ['calves'], []],
  ['kbswing', 'Kettlebell Swing', 'Kettlebell swing', 'wr', 'kettlebell', ['glutes', 'hamstrings'], ['lowerBack', 'shoulders']],
  // Core
  ['crunch', 'Crunches', 'Crunches', 'bw', 'bodyweight', ['abs'], []],
  ['cablecrunch', 'Crunches am Kabel', 'Cable crunch', 'wr', 'cable', ['abs'], []],
  ['legraise', 'Beinheben hängend', 'Hanging leg raise', 'bw', 'bodyweight', ['abs'], ['forearms']],
  ['russiantwist', 'Russian Twist', 'Russian twist', 'bw', 'bodyweight', ['abs'], []],
  ['abwheel', 'Ab Wheel (Bauchroller)', 'Ab wheel rollout', 'bw', 'bodyweight', ['abs'], ['lowerBack', 'shoulders']],
  ['plank', 'Unterarmstütz (Plank)', 'Plank', 't', 'bodyweight', ['abs'], ['lowerBack', 'shoulders']],
  // Cardio
  ['run', 'Laufen', 'Running', 'c', 'cardio', [], ['quads', 'calves']],
  ['walk', 'Gehen / Laufband', 'Walking / treadmill', 'c', 'cardio', [], []],
  ['bike', 'Radfahren / Ergometer', 'Cycling / bike', 'c', 'cardio', [], ['quads']],
  ['rower', 'Rudergerät', 'Rowing machine', 'c', 'cardio', [], ['back']],
  ['elliptical', 'Crosstrainer', 'Elliptical', 'c', 'cardio', [], []],
  ['jumprope', 'Seilspringen', 'Jump rope', 't', 'cardio', ['calves'], []]
];
const EXERCISES = EX_ROWS.map(([id, de, en, kind, eq, m, s]) => ({id, de, en, kind, eq, m, s}));

/* MET values (energy per kg and hour) for a rough calorie estimate when Apple Health has none. */
const MET = {wr: 5, bw: 4.5, t: 4, c: 7};

/* Starter routines (the user can add them in Training → Routines). */
const STARTER_ROUTINES = [
  {key: 'full_a', de: 'Ganzkörper A', en: 'Full body A', ex: [['squat', 3, 8], ['bench', 3, 8], ['bbrow', 3, 10], ['ohp', 2, 10], ['plank', 3, 45]]},
  {key: 'full_b', de: 'Ganzkörper B', en: 'Full body B', ex: [['deadlift', 3, 5], ['dbincline', 3, 10], ['latpulldown', 3, 10], ['lunge', 2, 12], ['legraise', 3, 12]]},
  {key: 'push', de: 'Push (Drücken)', en: 'Push', ex: [['bench', 4, 8], ['dbpress', 3, 10], ['dbincline', 3, 10], ['lateral', 3, 15], ['pushdown', 3, 12]]},
  {key: 'pull', de: 'Pull (Ziehen)', en: 'Pull', ex: [['pullup', 4, 8], ['bbrow', 3, 8], ['cablerow', 3, 12], ['facepull', 3, 15], ['dbcurl', 3, 12]]},
  {key: 'legs', de: 'Beine', en: 'Legs', ex: [['squat', 4, 8], ['rdl', 3, 10], ['legpress', 3, 12], ['legcurl', 3, 12], ['calfraise', 4, 15]]}
];

if (typeof window !== 'undefined') Object.assign(window, {FOODS, MUSCLES, EXERCISES, MET, STARTER_ROUTINES});
