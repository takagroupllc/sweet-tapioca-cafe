// The drinks in the cups. Names come from the cold menu at sweettapiocacafe.com/menu (read December 25, 2026).
// Each game deals five drinks, from different sections, and a player sees the whole list before any drink repeats.
// To add a drink, copy a line. To drop one, delete its line. Each line is:
//   ['first line|second line on the backdrop', 'drink colours from the surface down', 'whip']
// The last part is only for drinks topped with whipped cream (as the cafe listed them, December 26, 2026).
// A colour after it, as in 'whip #33231f', adds crumbs of that colour on top.
var MENU = {
  'Milk teas': [
    ['Classic|Milk Tea', '#f3e2c8 #d9b48a #c49a6c'],
    ['Sakura Rose|Milk Tea', '#fdeef0 #f7c6d0 #e79bb0'],
    ['Strawberry|Milk Tea', '#fff1f1 #fbb9c2 #f08a9b'],
    ['Ube Royal|Milk Tea', '#cdb0ec #a47ad8 #7d4fbd'],
    ['Hokkaido|Milk Tea', '#f4dfbd #d8a76b #a86f3a'],
    ['Horchata|Milk Tea', '#fbf1df #ecd5ae #cfa36c'],
    ['Coconut|Milk Tea', '#ffffff #f3eadb #ddc9a8'],
    ['Mango|Milk Tea', '#fff0c4 #ffd070 #f7ae3c'],
    ['Thai|Milk Tea', '#fbd9ae #f29a4b #d9692b'],
    ['Taro|Milk Tea', '#e9dcf5 #c9aee3 #a788cb'],
    ['Oreo|Milk Tea', '#f7f3ee #cfc4ba #75675f', 'whip #33231f'],
    ['Tiramisu|Milk Tea', '#fbeed6 #d0a171 #6f4529'],
    ['Okinawa|Milk Tea', '#ead0a9 #b87d47 #7b4a26'],
    ['Caramel Biscoff|Milk Tea', '#f0d9b5 #d6a56c #b87f45', 'whip']
  ],
  'Fruit teas': [
    ['Grapefruit|Strawberry Lime', '#ffc2a8 #ff8f7d #ef5a63'],
    ['Dragon Fruit|Lemonade', '#ffe37a #f77fb4 #d92b86'],
    ['Raspberry Strawberry|Fruit Tea', '#ff9aa8 #ec4a6b #b81f4c'],
    ['Lychee|Passion Fruit Tea', '#fff1c2 #ffd45e #f5a52a'],
    ['Pineapple Mango|Fruit Tea', '#ffe04a #ffc21f #ff9d1c'],
    ['Peachy Lychee|Fruit Tea', '#ffeade #ffc3a0 #fb9c78'],
    ['Sweet Tapioca|Fruit Tea', '#ffd58a #fb9a6a #e8606a'],
    ['Lychee Rose|Fruit Tea', '#fff3f0 #fbcdd2 #ee9fb0'],
    ['Peachy Rose|Fruit Tea', '#ffe2cf #fdb3a0 #ee8596']
  ],
  'Cold coffee': [
    ['Creme Brulee|Coffee', '#fbe8bd #c08a50 #5e3820'],
    ['Coconut|Coffee', '#ffffff #cda984 #5b3822'],
    ['Pandan|Coffee', '#d5ebb0 #a5bb6d #5c3b22'],
    ['Ube|Coffee', '#d5bcf0 #9a6fcb #57351f'],
    ['Viet|Coffee', '#6b4024 #8a5a35 #f3dfba']
  ],
  'Cold matcha': [
    ['Classic|Matcha', '#7fa83f #a9c96b #eef3dc'],
    ['Dragon Fruit|Matcha', '#8fb84a #a9c96b #f07ab5 #d92b86'],
    ['Strawberry|Matcha', '#8fb84a #d5e3b4 #fbd0d3 #ee5f76'],
    ['Red Bean|Matcha', '#86ae45 #d9e4bd #8f3b3b'],
    ['Tiramisu|Matcha', '#fbeed6 #9dbf5c #8a5c38'],
    ['Mango|Matcha', '#8fb84a #d9d879 #ffbe3b'],
    ['Ube Oasis|Matcha', '#8fb84a #c9d3b0 #a47ad8 #7d4fbd'],
    ['Raspberry White|Chocolate Matcha', '#8fb84a #f8f1e0 #d93a69']
  ],
  'Sparkling sodas': [
    ['Paradise|Soda', '#8ce3e0 #ffd76a #ff8d6b'],
    ['Sweet Sunrise|Soda', '#ffe06a #ffab45 #f0564f'],
    ['Tropical Delight|Soda', '#ffe27a #8fdcb0 #37b9c4'],
    ['Pixie|Soda', '#c7ecff #e3bdf5 #ff8fc4'],
    ['Dr. Tiramisu|Soda', '#f7e4c6 #8c4b32 #4e2018']
  ],
  'Cremes': [
    ['Brown Sugar with|Crème Brûlée Foam', '#fbe6b4 #f0dcc0 #a5672f'],
    ['Strawberry & Creme', '#fff4f1 #ffd3d8 #fb6f86 #e93f5f'],
    ['Mango & Creme', '#fffaf0 #ffe6ae #ffb52e']
  ],
  'Lemonades': [
    ['Lavender|Lemonade', '#d9c6f5 #e9ddb8 #ffe97a'],
    ['Strawberry|Lemonade', '#ffee9c #ffa9a0 #f0566d']
  ],
  'Smoothies': [
    ['Strawberry|Smoothie', '#ffb3bd #f77b8e #e6506b', 'whip'],
    ['Chocolate|Smoothie', '#b98a66 #8b5a3a #633a22', 'whip'],
    ['Avocado|Smoothie', '#e6efb0 #c2d67c #96b551', 'whip'],
    ['Matcha|Smoothie', '#c5dc95 #9cbf5e #77a03c', 'whip'],
    ['Mango|Smoothie', '#ffd970 #ffbd3a #f59d1c', 'whip'],
    ['Mangonada|Smoothie', '#ffc83d #ffa928 #c92f2b', 'whip'],
    ['Dragon Fruit|Smoothie', '#ff9fd0 #ee4fa2 #c71f7c', 'whip'],
    ['Strawberry Lava|Smoothie', '#fff1ee #f7768a #cf2744', 'whip'],
    ['Strawberry|Cheesecake Smoothie', '#fff3d9 #fbc3bf #ef7f8d'],
    ['Pineapple Toasted|Coconut Smoothie', '#ffe98a #fff0b0 #ffd640', 'whip #b9793a']
  ],
  'Slushes': [
    ['Taro|Slush', '#e4d4f7 #bf9fe6 #9a75d0'],
    ['Coconut|Slush', '#ffffff #f0f7f7 #cfe6ea'],
    ['Mango|Slush', '#ffe389 #ffc64a #ffab2a']
  ]
};

// Drinks that are only offered for a while. From the first day to the last (year-month-day) one of them
// is the final frame of every game, and outside those days they never appear. Next season, change the dates and drinks.
var SEASONALS = [
  { from: '2026-11-03', until: '2027-01-10', drinks: [
    ['Tinsel & Taro', '#f6efff #b893e0 #6a4030'],
    ['Merry Mule|Matcha', '#86ae45 #f0d9a0 #e0455a #b51f3c'],
    ['Butter Brew|Float', '#fff6dc #f2c46b #c47c2a'],
    ['It’s Giving Purple|Milk Tea', '#f3dcae #a77bd6 #8a5cc4 #7d5139']
  ] }
];

// The link that "Challenge a friend" sends. On your own website the game uses its own address
// automatically, so this is only used while it is opened inside Claude.
var GAME_LINK = 'https://claude.ai/artifact/9fXMy2at79ukTcuVow7sSt';
