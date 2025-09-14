const fs = require("fs");
const path = require("path");

const outputFile = "combined.csv";
const files = fs.readdirSync(".").filter(file => file.endsWith(".csv") && file !== outputFile);

if (files.length === 0) {
    console.log("❌ No CSV files found.");
    process.exit(0);
}

let combinedData = "";
let isFirstFile = true;

files.forEach(file => {
    const content = fs.readFileSync(file, "utf8").trim();
    const lines = content.split("\n");

    if (lines.length === 0) return;

    if (isFirstFile) {
        combinedData += lines.join("\n") + "\n"; // include header
        isFirstFile = false;
    } else {
        combinedData += lines.slice(1).join("\n") + "\n"; // skip header
    }
});

fs.writeFileSync(outputFile, combinedData.trim());
console.log(`✅ Combined ${files.length} CSV files into '${outputFile}'`);
