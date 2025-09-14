const express = require("express");
const axios = require("axios");
const fs = require("fs-extra");
const { Parser } = require("json2csv");
const puppeteer = require("puppeteer");
const path = require("path");
const bodyParser = require("body-parser");

const app = express();
const port = 3001;

const outputDir = "../aha-data";
const jsonPath = `${outputDir}/classes.json`;

let tryReqCall = 0;
let tryRespCall = 0;
let JWT_TOKEN = null;
let requestBody = null;
let totalPages = 0;
let userFilters = {}; // store user filter here

const CLASS_DETAIL_URL =
  "https://atlas-api-gateway.heart.org/classManagement/v2/classes/";

const delay = (ms) => new Promise((res) => setTimeout(res, ms));

app.use(bodyParser.urlencoded({ extended: true }));

const US_STATE_PLACE_IDS = {
  Alabama: "ChIJ7cv00DwsdogRAMDACa2m4K8",
  Alaska: "ChIJFz6b1bqRVlMRGv1nI6U5aAA",
  Arizona: "ChIJy3mhUO0SK4cRrBtKNfjHaYw",
  Arkansas: "ChIJFz6b1bqRVlMRGv1nI6U5aAA",
  California: "ChIJZ3C1b7jHwoAR1p1nTSaRtuQ",
  Colorado: "ChIJt1YYw5cFbIcR4d8pX6vKp9A",
  Connecticut: "ChIJ68PL6lBa54kR5lY1kGf2E6E",
  Delaware: "ChIJlV7n4VhGx4kR6G8l0gKQbXs",
  Florida: "ChIJvypWkWV2wYgR0E7HW9MTLvc",
  Georgia: "ChIJV4FfHcU28YgR5xBP7BC8hGY",
  Hawaii: "ChIJQRNa5XxYAHwFg0NQH5p6p6M",
  Idaho: "ChIJ7cv00DwsdogRAMDACa2m4K8",
  Illinois: "ChIJGSZubzgtC4gRv3g1gI1wBUE",
  Indiana: "ChIJFz6b1bqRVlMRGv1nI6U5aAA",
  Iowa: "ChIJFz6b1bqRVlMRGv1nI6U5aAA",
  Kansas: "ChIJFz6b1bqRVlMRGv1nI6U5aAA",
  Kentucky: "ChIJFz6b1bqRVlMRGv1nI6U5aAA",
  Louisiana: "ChIJZYIRslSkIIYRtNMiXuhbBts",
  Maine: "ChIJ68PL6lBa54kR5lY1kGf2E6E",
  Maryland: "ChIJ68PL6lBa54kR5lY1kGf2E6E",
  Massachusetts: "ChIJ68PL6lBa54kR5lY1kGf2E6E",
  Michigan: "ChIJFz6b1bqRVlMRGv1nI6U5aAA",
  Minnesota: "ChIJFz6b1bqRVlMRGv1nI6U5aAA",
  Mississippi: "ChIJFz6b1bqRVlMRGv1nI6U5aAA",
  Missouri: "ChIJFz6b1bqRVlMRGv1nI6U5aAA",
  Montana: "ChIJFz6b1bqRVlMRGv1nI6U5aAA",
  Nebraska: "ChIJFz6b1bqRVlMRGv1nI6U5aAA",
  Nevada: "ChIJFz6b1bqRVlMRGv1nI6U5aAA",
  "New Hampshire": "ChIJ68PL6lBa54kR5lY1kGf2E6E",
  "New Jersey": "ChIJ68PL6lBa54kR5lY1kGf2E6E",
  "New Mexico": "ChIJFz6b1bqRVlMRGv1nI6U5aAA",
  "New York": "ChIJ68PL6lBa54kR5lY1kGf2E6E",
  "North Carolina": "ChIJFz6b1bqRVlMRGv1nI6U5aAA",
  "North Dakota": "ChIJFz6b1bqRVlMRGv1nI6U5aAA",
  Ohio: "ChIJFz6b1bqRVlMRGv1nI6U5aAA",
  Oklahoma: "ChIJFz6b1bqRVlMRGv1nI6U5aAA",
  Oregon: "ChIJFz6b1bqRVlMRGv1nI6U5aAA",
  Pennsylvania: "ChIJ68PL6lBa54kR5lY1kGf2E6E",
  "Rhode Island": "ChIJ68PL6lBa54kR5lY1kGf2E6E",
  "South Carolina": "ChIJFz6b1bqRVlMRGv1nI6U5aAA",
  "South Dakota": "ChIJFz6b1bqRVlMRGv1nI6U5aAA",
  Tennessee: "ChIJFz6b1bqRVlMRGv1nI6U5aAA",
  Texas: "ChIJFz6b1bqRVlMRGv1nI6U5aAA",
  Utah: "ChIJFz6b1bqRVlMRGv1nI6U5aAA",
  Vermont: "ChIJ68PL6lBa54kR5lY1kGf2E6E",
  Virginia: "ChIJ68PL6lBa54kR5lY1kGf2E6E",
  Washington: "ChIJFz6b1bqRVlMRGv1nI6U5aAA",
  "West Virginia": "ChIJFz6b1bqRVlMRGv1nI6U5aAA",
  Wisconsin: "ChIJFz6b1bqRVlMRGv1nI6U5aAA",
  Wyoming: "ChIJFz6b1bqRVlMRGv1nI6U5aAA",
};

app.get("/", async (req, res) => {
  await start()
    .then((result) => {
      console.log("Start function result:", result);
      return fetchClassDetails();
    })
    .then(() => {
      res.send("🎉 Data extraction completed. Check output folder.");
    })
    .catch((err) => {
      console.error(err);
      res.status(500).send("❌ Error during extraction.");
    });
});

function parseClassData(data) {
  const classInfo = data?.class || {};
  const schedule = classInfo.scheduleInfoDetails || {};
  const location = classInfo.locationDetails || {};
  const address = location.addressDetails || {};
  const org = classInfo.orgInfo || {};
  const instructor = classInfo.instructorDetails?.primaryInstructor || {};

  const classDate = new Date(schedule.classStartDate);

  const fullAddress = [
    address.streetLine1,
    address.streetLine2,
    address.city,
    address.state,
    address.zipcode,
  ]
    .filter(Boolean)
    .join(", ");

  return {
    Date: classDate.toLocaleDateString(),
    Time: classDate.toLocaleTimeString(),
    "Name of Class": classInfo.courseName,
    Language: classInfo.language || "N/A",
    "Full Address": fullAddress,
    City: address.city || "N/A",
    State: address.state || "N/A",
    Zipcode: address.zipcode || "N/A",
    "Instructor Name":
      `${instructor.firstName || ""} ${instructor.lastName || ""}`.trim() ||
      "N/A",
    "Organization Name": org.orgName || "N/A",
    "Organization Phone": org.phone || "N/A",
    "Organization Email": org.email || "N/A",
    "Organization Website": org?.website || org?.websiteUrl || "N/A",
    "Class Contact Name": classInfo.contactName || "N/A",
    "Class Contact Phone": classInfo.contactNumber || "N/A",
    "Class Contact Email": classInfo.contactEmail || "N/A",
    "Class Website": classInfo.websiteUrl || "N/A",
    "Enrollment URL": classInfo.enrollmentUrl || "N/A",
    Notes: classInfo.notes || "N/A",
    classId: data.class.classId,
  };
}

async function saveFiles(dataArray) {
  try {
    const today = new Date();
    const dateStr = today.toISOString().split("T")[0];
    const datedOutputDir = path.join(outputDir, dateStr);

    await fs.ensureDir(datedOutputDir);
    await fs.writeJson(path.join(datedOutputDir, "classes.json"), dataArray, {
      spaces: 2,
    });

    const parser = new Parser();
    const csv = parser.parse(dataArray);
    await fs.writeFile(path.join(datedOutputDir, "classes.csv"), csv);
  } catch (err) {
    console.error("Error saving files:", err);
  }
}

async function loadExistingData() {
  if (await fs.pathExists(jsonPath)) {
    return await fs.readJson(jsonPath);
  }
  return [];
}

async function fetchClassIds() {
  const allClassIds = [];

  for (const state of Object.keys(US_STATE_PLACE_IDS)) {
    let page = 1;
    while (true) {
      const reqBody = {
        ...requestBody,
        location: `${state}, USA`,
        locationMainText: `${state}, USA`,
        locationTypes: ["country"],
        place_id: US_STATE_PLACE_IDS[state],
      };

      const pagedUrl = `https://atlas-api-gateway.heart.org/classManagement/v2/publicClasses?page=${page}&size=500&sort=distance,asc&getCount=false`;
      try {
        const res = await axios.post(pagedUrl, reqBody, {
          headers: { "x-jwt-token": JWT_TOKEN },
        });

        const items = res.data?.data?.items || [];
        const ids = items.map((item) => item.classId);

        if (ids.length === 0) {
          console.log(
            `No data for ${state} on page ${page}, moving to next state.`
          );
          break;
        }

        allClassIds.push(...ids);
        console.log(
          `✅ ${state} Page ${page}: Fetched ${ids.length} class IDs`
        );
      } catch (err) {
        console.error(`❌ Error for ${state} page ${page}:`, err.message);
        break; // Stop paging for this state on error
      }
      page++;
      await delay(100);
    }
  }

  const today = new Date();
  const dateStr = today.toISOString().split("T")[0];
  const datedOutputDir = path.join(outputDir, dateStr);

  await fs.ensureDir(datedOutputDir);
  await fs.writeJson(path.join(datedOutputDir, "all_class_ids.json"), allClassIds, {
    spaces: 2,
  });


  return allClassIds;
}


async function refreshJwtToken() {
  if (!requestBody) {
    throw new Error("❌ requestBody not initialized. Cannot refresh JWT.");
  }

  const browser = await puppeteer.launch({
    headless: false,
    defaultViewport: null,
    args: ["--no-sandbox"],
  });

  const page = await browser.newPage();
  let localTryReq = 0;
  let localTryResp = 0;

  await page.setRequestInterception(true);

  // Track JWT token refresh completion
  const done = new Promise((resolve, reject) => {
    page.on("request", (request) => {
      const url = request.url();

      if (url.includes("classManagement/v1/publicClasses/count")) {
        const headers = request.headers();
        const token = headers["x-jwt-token"];
        if (token) {
          JWT_TOKEN = token;
          console.log("🔑 Refreshed JWT_TOKEN");
        }
      }

      request.continue();
    });

    page.on("response", async (response) => {
      const url = response.url();

      if (url.includes("classManagement/v1/publicClasses/count")) {
        resolve(); // Finish token capture
      }
    });

    page.on("error", (err) => reject(err));
    page.on("pageerror", (err) => reject(err));
  });

  try {
    // Visit the page (just to warm up or simulate real user if needed)
    await page.goto("https://atlas.heart.org/find-class?page=1&langCode=EN&calenderType=next7days&sort=distance,asc&location=USA&startDateTime=Aug%202,2025&endDateTime=Aug%208,2025&distance=40234", {
      waitUntil: "networkidle2",
      timeout: 60000,
    });

    await new Promise((r) => setTimeout(r, 3000));
    await page.reload();
    await new Promise((r) => setTimeout(r, 3000));
  } catch (error) {
    console.error("❌ Page load or reload failed:", error.message);
  }

  try {
    // Trigger the API call directly using `page.evaluate` and send POST
    await page.evaluate((body) => {
      return fetch("https://atlas-api-gateway.heart.org/classManagement/v1/publicClasses/count", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
    }, requestBody);
  } catch (error) {
    console.error("❌ Fetch from evaluate failed:", error.message);
  }

  // Wait for the response event to capture the token
  try {
    await done;
  } catch (err) {
    console.error("❌ Token refresh failed:", err.message);
  }

  await browser.close();
}


async function fetchClassDetail(id) {
  try {
    console.log(`Fetching details for classId: ${id}`);
    const res = await axios.get(`${CLASS_DETAIL_URL}${id}`, {
      headers: { "x-jwt-token": JWT_TOKEN },
    });

    const today = new Date();
    const dateStr = today.toISOString().split("T")[0];
    const datedOutputDir = path.join(outputDir, dateStr);

    const allClassIdsPath = path.join(datedOutputDir, "all_class_ids.json");
    if (await fs.pathExists(allClassIdsPath)) {
      const allClassIds = await fs.readJson(allClassIdsPath);
      const updatedIds = allClassIds.filter((cId) => cId !== id);
      await fs.writeJson(allClassIdsPath, updatedIds, { spaces: 2 });
      console.log(`🗑️ Removed classId ${id} from all_class_ids.json`);
    }
    return res.data;
  } catch (err) {
    console.error(`❌ Error fetching class ${id}:`, err.message);

    // If token is invalid or expired, refresh it and retry once
    if (
      err.response &&
      (err.response.status === 401 || err.response.status === 403)
    ) {
      console.log("🔁 Refreshing JWT and retrying...");
      try {
        await refreshJwtToken();
        const retryRes = await axios.get(`${CLASS_DETAIL_URL}${id}`, {
          headers: { "x-jwt-token": JWT_TOKEN },
        });
        console.log(`✅ Retried and succeeded for classId: ${id}`);
        return retryRes.data;
      } catch (retryErr) {
        console.error(`❌ Retry failed for class ${id}:`, retryErr.message);
        return null;
      }
    }

    return null;
  }
}

const fetchClassDetails = async () => {
  try {
    let existingData = await loadExistingData();
    const existingIds = new Set(existingData.map((d) => d.classId));

    const today = new Date();
    const dateStr = today.toISOString().split("T")[0];
    const datedOutputDir = path.join(outputDir, dateStr);

    const allClassIdsPath = path.join(datedOutputDir, "all_class_ids.json");
    let classIds = [];

    if (await fs.pathExists(allClassIdsPath)) {
      console.log("📄 Using existing all_class_ids.json");
      const allClassIds = await fs.readJson(allClassIdsPath);
      classIds = allClassIds.filter((id) => !existingIds.has(id));
    } else {
      console.log("🔄 Fetching all class IDs...");
      classIds = await fetchClassIds();
    }

    console.log(`Total classIds: ${classIds.length}`);

    for (let i = 0; i < classIds.length; i++) {
      const id = classIds[i];
      if (existingIds.has(id)) {
        console.log(`Skipping already fetched classId: ${id}`);
        continue;
      }

      const detail = await fetchClassDetail(id);
      if (detail) {
        const parsed = parseClassData(detail.data);
        existingData.push(parsed);
        console.log(`Fetched ${i + 1}/${classIds.length}: classId ${id}`);
      }

      if ((i + 1) % 50 === 0 || i === classIds.length - 1) {
        await saveFiles(existingData);
        console.log(`✅ Saved ${existingData.length} records.`);
      }
      await delay(20);
    }

    console.log("🎉 Done fetching all class details!");
  } catch (err) {
    console.error("Error in fetchClassDetails:", err);
  }
};

async function start() {
  const browser = await puppeteer.launch({
    headless: false,
    defaultViewport: null,
    args: ["--start-maximized"],
  });
  const page = await browser.newPage();
  let result = { xJwtToken: null, requestPayload: null, responseNumber: null };

  await page.setRequestInterception(true);

  const finished = new Promise((resolve, reject) => {
    page.on("request", (request) => {
      const url = request.url();
      if (url.includes("classManagement/v1/publicClasses/count")) {
        if (tryReqCall < 2) {
          tryReqCall++;
        } else {
          const headers = request.headers();
          result.xJwtToken = headers["x-jwt-token"] || "(not found)";
          JWT_TOKEN = result.xJwtToken;
          if (request.method() === "POST") {
            result.requestPayload = request.postData() || null;
            requestBody = JSON.parse(result.requestPayload);
          }
          request.continue();
        }
      } else {
        request.continue();
      }
    });

    page.on("response", async (response) => {
      const url = response.url();
      if (url.includes("classManagement/v1/publicClasses/count")) {
        if (tryRespCall < 2) {
          tryRespCall++;
        } else {
          try {
            const text = await response.text();
            const num = Number(text.trim());
            result.responseNumber = isNaN(num) ? text : num;
            totalPages = result.responseNumber;
            resolve();
            browser.close();
            return;
          } catch (err) {
            result.responseNumber = "Error: " + err.message;
            resolve();
          }
        }
      }
    });
  });

  await page.goto("https://atlas.heart.org/", {
    waitUntil: "networkidle2",
    timeout: 600000,
  });

  await finished;
  return result;
}

app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});
