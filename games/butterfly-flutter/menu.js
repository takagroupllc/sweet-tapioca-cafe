// Every drink the butterfly can fly over. Names come from sweettapiocacafe.com/menu (read December 25, 2026).
// To add a drink, copy a line. To drop one, delete its line. Each line is:
//   [name, sky, straw, drink colours from the surface down]      (skies and straws are listed at the bottom)
var MENU_DRINKS = [
  // Milk teas
  ['Classic Milk Tea', 'blue', 'navy', '#f3e2c8 #d9b48a #c49a6c'],
  ['Sakura Rose Milk Tea', 'pink', 'rose', '#fdeef0 #f7c6d0 #e79bb0'],
  ['Strawberry Milk Tea', 'pink', 'red', '#fff1f1 #fbb9c2 #f08a9b'],
  ['Ube Royal Milk Tea', 'violet', 'purple', '#cdb0ec #a47ad8 #7d4fbd'],
  ['Hokkaido Milk Tea', 'blue', 'navy', '#f4dfbd #d8a76b #a86f3a'],
  ['Horchata Milk Tea', 'gold', 'brown', '#fbf1df #ecd5ae #cfa36c'],
  ['Coconut Milk Tea', 'aqua', 'teal', '#ffffff #f3eadb #ddc9a8'],
  ['Mango Milk Tea', 'gold', 'orange', '#fff0c4 #ffd070 #f7ae3c'],
  ['Thai Milk Tea', 'gold', 'orange', '#fbd9ae #f29a4b #d9692b'],
  ['Taro Milk Tea', 'violet', 'purple', '#e9dcf5 #c9aee3 #a788cb'],
  ['Oreo Milk Tea', 'blue', 'navy', '#f7f3ee #cfc4ba #75675f'],
  ['Tiramisu Milk Tea', 'gold', 'brown', '#fbeed6 #d0a171 #6f4529'],
  ['Okinawa Milk Tea', 'blue', 'navy', '#ead0a9 #b87d47 #7b4a26'],
  ['Caramel Biscoff Milk Tea', 'blue', 'navy', '#f0d9b5 #d6a56c #b87f45'],
  // Fruit teas
  ['Grapefruit Strawberry Lime', 'mint', 'red', '#ffc2a8 #ff8f7d #ef5a63'],
  ['Dragon Fruit Lemonade', 'pink', 'magenta', '#ffe37a #f77fb4 #d92b86'],
  ['Raspberry Strawberry Fruit Tea', 'pink', 'red', '#ff9aa8 #ec4a6b #b81f4c'],
  ['Lychee Passion Fruit Tea', 'aqua', 'orange', '#fff1c2 #ffd45e #f5a52a'],
  ['Pineapple Mango Fruit Tea', 'gold', 'orange', '#ffe04a #ffc21f #ff9d1c'],
  ['Peachy Lychee Fruit Tea', 'aqua', 'coral', '#ffeade #ffc3a0 #fb9c78'],
  ['Sweet Tapioca Fruit Tea', 'blue', 'navy', '#ffd58a #fb9a6a #e8606a'],
  ['Lychee Rose Fruit Tea', 'pink', 'rose', '#fff3f0 #fbcdd2 #ee9fb0'],
  ['Peachy Rose Fruit Tea', 'pink', 'coral', '#ffe2cf #fdb3a0 #ee8596'],
  // Cold coffee
  ['Creme Brulee Coffee', 'gold', 'brown', '#fbe8bd #c08a50 #5e3820'],
  ['Coconut Coffee', 'aqua', 'brown', '#ffffff #cda984 #5b3822'],
  ['Pandan Coffee', 'mint', 'green', '#d5ebb0 #a5bb6d #5c3b22'],
  ['Ube Coffee', 'violet', 'purple', '#d5bcf0 #9a6fcb #57351f'],
  ['Viet Coffee', 'gold', 'brown', '#6b4024 #8a5a35 #f3dfba'],
  // Cold matcha
  ['Classic Matcha', 'mint', 'green', '#7fa83f #a9c96b #eef3dc'],
  ['Dragon Fruit Matcha', 'mint', 'magenta', '#8fb84a #a9c96b #f07ab5 #d92b86'],
  ['Strawberry Matcha', 'mint', 'red', '#8fb84a #d5e3b4 #fbd0d3 #ee5f76'],
  ['Red Bean Matcha', 'mint', 'brown', '#86ae45 #d9e4bd #8f3b3b'],
  ['Tiramisu Matcha', 'gold', 'green', '#fbeed6 #9dbf5c #8a5c38'],
  ['Mango Matcha', 'gold', 'green', '#8fb84a #d9d879 #ffbe3b'],
  ['Ube Oasis Matcha', 'violet', 'green', '#8fb84a #c9d3b0 #a47ad8 #7d4fbd'],
  ['Raspberry White Chocolate Matcha', 'mint', 'magenta', '#8fb84a #f8f1e0 #d93a69'],
  // Hot drinks
  ['Cinnamon Spice Tea Latte', 'gold', 'brown', '#fbeedb #dcae7c #b9763f'],
  ['Coconut Vanilla Tea Latte', 'aqua', 'teal', '#ffffff #f6e8cb #dfbf8e'],
  ['Hot Chocolate', 'blue', 'brown', '#fff6ea #8d5a3a #56301c'],
  ['Hot Coffee', 'blue', 'navy', '#a06c40 #5f3a20 #3d2212'],
  ['Masala Chai', 'gold', 'orange', '#f8e2bf #d79a5c #b06f35'],
  ['Chocolate Hazelnut Coffee Latte', 'gold', 'brown', '#f6e3c8 #ad7a50 #66402a'],
  ['Hot Matcha Latte', 'mint', 'green', '#f3f6e2 #b7d07d #86ab48'],
  // Sparkling sodas
  ['Paradise Soda', 'aqua', 'coral', '#8ce3e0 #ffd76a #ff8d6b'],
  ['Sweet Sunrise Soda', 'gold', 'red', '#ffe06a #ffab45 #f0564f'],
  ['Tropical Delight Soda', 'aqua', 'teal', '#ffe27a #8fdcb0 #37b9c4'],
  ['Pixie Soda', 'pink', 'magenta', '#c7ecff #e3bdf5 #ff8fc4'],
  ['Dr. Tiramisu Soda', 'blue', 'brown', '#f7e4c6 #8c4b32 #4e2018'],
  // Cremes
  ['Brown Sugar with Crème Brûlée Foam', 'gold', 'brown', '#fbe6b4 #f0dcc0 #a5672f'],
  ['Strawberry & Creme', 'pink', 'red', '#fff4f1 #ffd3d8 #fb6f86 #e93f5f'],
  ['Mango & Creme', 'gold', 'orange', '#fffaf0 #ffe6ae #ffb52e'],
  // Lemonades
  ['Lavender Lemonade', 'violet', 'purple', '#d9c6f5 #e9ddb8 #ffe97a'],
  ['Strawberry Lemonade', 'pink', 'red', '#ffee9c #ffa9a0 #f0566d'],
  // Smoothies
  ['Strawberry Smoothie', 'pink', 'red', '#ffb3bd #f77b8e #e6506b'],
  ['Chocolate Smoothie', 'blue', 'brown', '#b98a66 #8b5a3a #633a22'],
  ['Avocado Smoothie', 'mint', 'green', '#e6efb0 #c2d67c #96b551'],
  ['Matcha Smoothie', 'mint', 'green', '#c5dc95 #9cbf5e #77a03c'],
  ['Mango Smoothie', 'gold', 'orange', '#ffd970 #ffbd3a #f59d1c'],
  ['Mangonada Smoothie', 'gold', 'red', '#ffc83d #ffa928 #c92f2b'],
  ['Dragon Fruit Smoothie', 'pink', 'magenta', '#ff9fd0 #ee4fa2 #c71f7c'],
  ['Strawberry Lava Smoothie', 'pink', 'red', '#fff1ee #f7768a #cf2744'],
  ['Strawberry Cheesecake Smoothie', 'pink', 'coral', '#fff3d9 #fbc3bf #ef7f8d'],
  ['Pineapple Toasted Coconut Smoothie', 'aqua', 'orange', '#d9a566 #fff0b0 #ffd640'],
  // Slushes
  ['Taro Slush', 'violet', 'purple', '#e4d4f7 #bf9fe6 #9a75d0'],
  ['Coconut Slush', 'aqua', 'teal', '#ffffff #f0f7f7 #cfe6ea'],
  ['Mango Slush', 'gold', 'orange', '#ffe389 #ffc64a #ffab2a']
];

// Drinks that are only offered for a while. They come up more often than the others from their first
// day to their last (year-month-day), and never outside it. Next season, change the dates and drinks.
var SEASONALS = [
  { label: 'winter seasonal', from: '2026-11-03', until: '2027-01-10', drinks: [
    ['Tinsel & Taro', 'violet', 'purple', '#f6efff #b893e0 #6a4030'],
    ['Merry Mule Matcha', 'mint', 'red', '#86ae45 #f0d9a0 #e0455a #b51f3c'],
    ['Butter Brew Float', 'gold', 'brown', '#fff6dc #f2c46b #c47c2a'],
    ['It’s Giving Purple', 'violet', 'purple', '#f3dcae #a77bd6 #8a5cc4 #7d5139']
  ] }
];

var SKIES = { blue: ['#29abe2', '#c4ebfb'], gold: ['#35b4e4', '#fff0ae'], pink: ['#6db9f0', '#ffd6dc'], mint: ['#45c0d0', '#e6f2b8'], violet: ['#8ea2f0', '#f0d8ff'], aqua: ['#2fb9dc', '#d6fbf0'] };
var STRAWS = { navy: '#0e265c', orange: '#ff9d1c', red: '#e93f5f', magenta: '#d92b86', purple: '#7d4fbd', green: '#6f9e35', brown: '#8a5530', teal: '#12a5ad', rose: '#ef86a6', coral: '#ff7d5c' };

// The link that "Challenge a friend" sends. On your own website the game uses its own address
// automatically, so this is only used while it is opened inside Claude.
var GAME_LINK = 'https://sweettapiocacafe.com/games/butterfly-flutter/';
