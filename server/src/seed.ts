import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "./config/db.js";
import { Product } from "./models/index.js";

const IMG = "https://raw.githubusercontent.com/avinashdm/gs-images/main/greencart/";

// Your frontend filters by the category NAME, so these names must match
// the "name" values in your categoriesData (src/assets/assets) exactly.
const CATEGORY_NAMES: Record<string, string> = {
  bakery: "Bakery",
  "pantry-staples": "Pantry Staples",
  beverages: "Beverages",
  "fruits-vegetables": "Fruits & Vegetables",
  "dairy-eggs": "Dairy & Eggs",
};

const p = (
  name: string,
  description: string,
  price: number,
  originalPrice: number,
  image: string,
  slug: string,
  unit: string,
  isOrganic = false
) => ({
  name,
  description,
  price,
  originalPrice,
  image: IMG + image + ".png",
  category: CATEGORY_NAMES[slug] ?? slug,
  unit,
  stock: 100,
  isOrganic,
  rating: 4.5,
  reviewCount: 12,
});

const products = [
  p("Butter Croissant 100g", "Flaky and buttery", 45, 50, "zvoeqbvrbrt7atqj0dbu", "bakery", "100g"),
  p("Organic Quinoa 500g", "High protein, Gluten-free", 420, 450, "cxrrgnf12xuhkr4dyhi2", "pantry-staples", "500g", true),
  p("Brown Bread 400g", "Soft and healthy, Ideal for breakfast", 35, 40, "vy1xa7zovcu22smzapzv", "bakery", "400g"),
  p("Barley 1kg", "Rich in fiber, Helps digestion", 140, 150, "spb5sgy8g24rned9nwog", "pantry-staples", "1kg"),
  p("Knorr Cup Soup 70g", "Convenient and tasty", 30, 35, "vnzb2qbwtpab5gnqvx0f", "pantry-staples", "70g"),
  p("Maggi Noodles 280g", "Instant and easy to cook", 50, 55, "dsep7owmwvfrukzbslqo", "pantry-staples", "280g"),
  p("Sprite 1.5L", "Chilled and refreshing, Perfect for celebrations", 60, 75, "daiglpvgna1dlhjplbve", "beverages", "1.5L"),
  p("Carrot 500g", "Sweet and crunchy, Good for eyesight, Ideal for juices and salads", 44, 50, "ceqgisupuizyste9aifg", "fruits-vegetables", "500g", true),
  p("Coca-Cola 1.5L", "Perfect for parties and gatherings, Best served chilled", 75, 80, "eljxcdud6fduwfim5rdx", "beverages", "1.5L"),
  p("Brown Rice 1kg", "Whole grain and nutritious", 110, 120, "dboutcrkdjhoxcvbbqne", "pantry-staples", "1kg"),
  p("Eggs 12 pcs", "Farm fresh, Rich in protein, Ideal for breakfast and baking", 85, 90, "cnjrpbcnqesqxy1wr30g", "dairy-eggs", "12pcs"),
  p("Banana 1 kg", "Sweet and ripe, High in potassium, Great for smoothies and snacking", 45, 50, "dsnmko6gqtyw31okby80", "fruits-vegetables", "1kg"),
  p("Basmati Rice 5kg", "Long grain and aromatic, Perfect for biryani", 520, 550, "evuovl2nlwdjukosfz23", "pantry-staples", "5kg"),
  p("Onion 500g", "Fresh and pungent, Perfect for cooking, A kitchen staple", 45, 50, "wnvtwlm2tphqburhsmyc", "fruits-vegetables", "500g"),
  p("7 Up 1.5L", "Refreshing lemon-lime flavor", 70, 76, "qt1ypzsoqni12ghf2ryp", "beverages", "1.5L"),
  p("Spinach 500g", "Rich in iron, High in vitamins, Perfect for soups and salads", 15, 18, "bhrtl76sscvmeiq4kchm", "fruits-vegetables", "500g", true),
  p("Orange 1 kg", "Juicy and sweet, Rich in Vitamin C, Perfect for juices and salads", 75, 80, "r1wxfortw5h12g7egx7k", "fruits-vegetables", "1kg"),
  p("Wheat Flour 5kg", "Soft and fluffy rotis, Rich in nutrients", 230, 250, "ooitbkcjcky0gkjmkatb", "pantry-staples", "5kg"),
  p("Grapes 500g", "Fresh and juicy, Rich in antioxidants, Perfect for snacking and fruit salads", 65, 70, "jsmb7caaokhnyci2coga", "fruits-vegetables", "500g"),
  p("Fanta 1.5L", "Sweet and fizzy", 65, 70, "nexecd3mgyzrpeun1bee", "beverages", "1.5L"),
  p("Paneer 200g", "Soft and fresh, Rich in protein, Ideal for curries and snacks", 85, 90, "vihqr6wquv57byurvz46", "dairy-eggs", "200g"),
  p("Mango 1 kg", "Sweet and flavorful, Perfect for smoothies and desserts, Rich in Vitamin A", 140, 150, "nb1mpxuo4fdcik6ey5yj", "fruits-vegetables", "1kg"),
  p("Tomato 1 kg", "Juicy and ripe, Rich in Vitamin C, Perfect for salads and sauces, Farm fresh quality", 28, 30, "kdbfytxisrjymgy0ubhk", "fruits-vegetables", "1kg", true),
  p("Potato 500g", "Fresh and organic, Rich in carbohydrates, Ideal for curries and fries", 35, 40, "tzibj2ntsnbn4e0u5kwv", "fruits-vegetables", "500g", true),
  p("Cheese 200g", "Creamy and delicious, Perfect for pizzas and sandwiches, Rich in calcium", 130, 140, "gek3mmiig3lixlkpxks8", "dairy-eggs", "200g"),
  p("Amul Milk 1L", "Fresh milk, Rich in calcium", 55, 60, "ooamzy497lhsj2gjuwby", "dairy-eggs", "1L"),
  p("Apple 1 kg", "Boosts immunity, Rich in fiber", 90, 100, "pjt1y6xdo46tluemhf0o", "fruits-vegetables", "1kg"),
];

const seed = async () => {
  await connectDB();

  // npm run seed -- --reset  : delete ALL existing products first
  if (process.argv.includes("--reset")) {
    const { deletedCount } = await Product.deleteMany({});
    console.log(`Deleted ${deletedCount} existing products`);
  }

  // add each product, or update it if a product with the same name already exists.
  // "stock" is only set when the product is created, so a re-run never resets your stock.
  const result = await Product.bulkWrite(
    products.map(({ stock, ...fields }) => ({
      updateOne: {
        filter: { name: fields.name },
        update: { $set: fields, $setOnInsert: { stock } },
        upsert: true,
      },
    }))
  );

  console.log(`Done: ${result.upsertedCount} added, ${result.modifiedCount} updated`);
  console.log("Categories in the database:", await Product.distinct("category"));
  await mongoose.disconnect();
};

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});