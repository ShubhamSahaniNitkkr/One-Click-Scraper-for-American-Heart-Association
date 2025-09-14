import React, { useState, useRef, useEffect } from "react";
import {
  ConfigProvider,
  Input,
  DatePicker,
  Button,
  AutoComplete,
  Space,
  Card,
  Spin,
  notification,
  message,
} from "antd";
import dayjs from "dayjs";
import "antd/dist/reset.css";
import "./App.css"; // optional if you want more custom styles

const { RangePicker } = DatePicker;

function useDebounce(callback, delay) {
  const timer = useRef(null);
  function debouncedFunction(...args) {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      callback(...args);
    }, delay);
  }
  useEffect(() => () => clearTimeout(timer.current), []);
  return debouncedFunction;
}

const App = () => {
  const [options, setOptions] = useState([]);
  const [location, setLocation] = useState("");
  const [placeId, setPlaceId] = useState("");
  const [dates, setDates] = useState([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [disabled, setDisabled] = useState(false);

  const fetchSuggestions = async (value) => {
    if (!value) return;
    setLoadingSuggestions(true);
    try {
      const res = await fetch(
        `/get-locations?location=${encodeURIComponent(value)}`
      );
      const json = await res.json();
      const locs = json?.locations || [];
      setOptions(
        locs.map(({ description, place_id }) => ({
          label: description,
          value: place_id,
          description,
        }))
      );
      setDropdownOpen(true);
    } catch (err) {
      console.error("Failed to fetch location suggestions:", err);
    } finally {
      setLoadingSuggestions(false);
    }
  };

  const debouncedFetch = useDebounce(fetchSuggestions, 600);

  const handleSearch = (value) => {
    if (value) {
      setLocation(value);
      debouncedFetch(value);
    }
  };

  const handleSelect = (value, option) => {
    setPlaceId(value);
    setLocation(option?.description || "");
    setDropdownOpen(false);
  };

  const handleExtract = async () => {
    const startDate = dates?.[0];
    const endDate = dates?.[1];

    if (!location || !placeId || !startDate || !endDate) {
      alert("Please select a location and date range.");
      return;
    }

    const requestBody = {
      langCode: ["EN"],
      location,
      locationMainText: location,
      locationTypes: ["country"],
      latLongOrder: "lat-long",
      fromDate: startDate.format("YYYY-MM-DD"),
      startDateTime: startDate.valueOf(),
      toDate: endDate.format("YYYY-MM-DD"),
      endDateTime: endDate.valueOf(),
      courseJoin: false,
      courses: [],
      enforceRadius: "true",
      classFormats: [],
      place_id: placeId,
      applyCountry: true,
    };

    try {
      setIsExtracting(true);
      setDisabled(true);

      message.success(
        "Extraction started ! Please check your backend terminal for realtime updates."
      );

      const response = await fetch("/fetch-class-details", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Something went wrong");
      }

      notification.success({
        message: "Extraction Complete",
        description: "Please check the backend terminal for logs.",
        placement: "bottomRight",
      });

      console.log("Data:", result.data);
    } catch (err) {
      console.error("Error extracting data:", err);
      alert("Failed to extract class details.");
    } finally {
      setIsExtracting(false);
    }
  };

  return (
    <ConfigProvider theme={{ token: { colorPrimary: "#1890ff" } }}>
      <div className="main-container">
        <Card
          title="Class Details Extractor"
          bordered={false}
          style={{
            boxShadow: "rgba(0, 0, 0, 0.1) 0px 4px 12px",
            borderRadius: 5,
            border: "1px solid gainsboro",
          }}
        >
          <Space direction="vertical" size="large" style={{ width: "100%" }}>
            <div style={{ position: "relative" }}>
              <AutoComplete
                options={options}
                style={{ width: "100%" }}
                onSearch={handleSearch}
                placeholder="Type Location"
                onSelect={handleSelect}
                value={location}
                open={dropdownOpen}
                onBlur={() => setDropdownOpen(false)}
                disabled={disabled}
                size="middle"
              />
              {loadingSuggestions && (
                <Spin
                  size="small"
                  style={{
                    position: "absolute",
                    top: "50%",
                    right: 10,
                    transform: "translateY(-50%)",
                  }}
                />
              )}
            </div>

            <RangePicker
              style={{ width: "100%" }}
              onChange={(val) => setDates(val)}
              disabled={disabled}
            />

            <div style={{ display: "flex", gap: 10, fontSize: 20 }}>
              <Button
                type="primary"
                block
                loading={isExtracting}
                onClick={handleExtract}
                disabled={disabled || dates.length !== 2 || !placeId}
                size="large"
              >
                {isExtracting ? "Extracting..." : "Extract"}
              </Button>

              {disabled && (
                <Button
                  size="large"
                  danger
                  onClick={() => window.location.reload()}
                >
                  Stop
                </Button>
              )}
            </div>
          </Space>
        </Card>
      </div>
    </ConfigProvider>
  );
};

export default App;
