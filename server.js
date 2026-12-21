// this loads the variable we have in .env file, so basically the MTA_API_KEY variable that we have
require("dotenv").config();
// this is like the panda library in python, it allows us to create a server and handle requests
const express = require("express");
const nodemailer = require("nodemailer");
//the purpose of app is to handle the requests and responses, it is like the main object of the server, we are going to have 3 different endpoints
// routes are basically the different endpoints that we are going to have, for example /arrivals, /bus, /routes
const app = express();
app.use(express.json());

// Gmail configuration
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD,
  },
});

async function sendEmail(subject, message) {
  await transporter.sendMail({
    from: process.env.GMAIL_USER,
    // I am the recipient of the email, so I am going to use my own email address, but you can change it to any email address you want
    to: process.env.GMAIL_RECIPIENT || process.env.GMAIL_USER,
    subject: subject,
    text: message,
  });
  console.log("Email sent successfully:", subject);
}

// this gets the variable that we have in the .env file, it is the MTA_API_KEY variable that we have
const API_KEY = process.env.MTA_API_KEY;
// in the documentation of the MTA API, it says that the base url is https://bustime-classic.mta.info/api/where, so we are going to use that as the base url for our requests
const BASE_URL = "https://bustime-classic.mta.info/api/where";
// siri is a protocol that allows us to get real-time information about the buses, we are going to use it to get the arrivals of the buses
const SIRI_URL =
  "https://bustime-classic.mta.info/api/siri/stop-monitoring.json";

// home page route, it is just a simple page that says "Welcome to BusBuddy!". The rest will be decorated with React, but for now we are just going to have a simple page that says "Welcome to BusBuddy!"
app.get("/", (req, res) => {
  console.log("Homepage request received");
  res.send("Welcome to BusBuddy!");
});
//the second endpoint is /arrivals, it is going to get the arrivals of the buses for a specific stop and route,
// it is going to use the SIRI protocol to get the real-time information about the buses

app.get("/arrivals", async (req, res) => {
  try {
    // Get the stop and route from the request
    const stopCode = req.query.stop;
    const route = req.query.route;

    // Check if the user provided a stop and route
    if (!stopCode || !route) {
      return res.status(400).json({
        error: "Bus route and stop are required",
      });
    }

    // Create the MTA API URL
    const url = `${SIRI_URL}?key=${API_KEY}&OperatorRef=MTA&MonitoringRef=${encodeURIComponent(stopCode)}&LineRef=${encodeURIComponent(route)}`;

    // Request information from the MTA API
    const response = await fetch(url, {
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      throw new Error(`MTA request failed with status ${response.status}`);
    }

    // Convert the JSON response into a JavaScript object
    const data = await response.json();

    const first_bus = data.Siri.ServiceDelivery.StopMonitoringDelivery[0];

    const bus_info = first_bus.MonitoredStopVisit || [];

    const arrivals = [];

    // Loop through the upcoming buses
    for (const visit of bus_info) {
      const journey = visit.MonitoredVehicleJourney;
      const call = journey.MonitoredCall;

      if (
        call &&
        call.ExpectedArrivalTime &&
        call.ArrivalStatus !== "cancelled"
      ) {
        arrivals.push({
          route: journey.PublishedLineName,
          destination: journey.DestinationName,
          arrivalTime: call.ExpectedArrivalTime,
        });
      }
    }

    res.json(arrivals);
  } catch (error) {
    res.status(502).json({
      error: error.message,
    });
  }
});
// Get bus stops
app.get("/bus", async (req, res) => {
  try {
    // Get the selected bus route
    const route = req.query.route;

    // Check if the user provided a route
    if (!route) {
      return res.status(400).json({
        error: "Bus route is required",
      });
    }

    const url = `${BASE_URL}/stops-for-route/${encodeURIComponent(route)}.json?key=${API_KEY}&includePolylines=false&version=2`;

    const response = await fetch(url, {
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      return res.status(502).json({
        error: "MTA request failed",
        status: response.status,
      });
    }

    const data = await response.json();

    const stops = data.data.references.stops;

    const busStops = [];

    for (const stop of stops) {
      busStops.push({
        id: stop.id,
        name: stop.name,
        code: stop.code,
        direction: stop.direction,
      });
    }

    res.json(busStops);
  } catch (error) {
    console.log(error.message);

    res.status(500).json({
      error: error.message,
    });
  }
});

// Get all available bus routes
app.get("/routes", async (req, res) => {
  try {
    const agencies = ["MTA NYCT", "MTABC"];
    const routes = [];

    for (const agency of agencies) {
      const url = `${BASE_URL}/routes-for-agency/${encodeURIComponent(agency)}.json?key=${API_KEY}&version=2`;

      const response = await fetch(url, {
        signal: AbortSignal.timeout(10000),
      });

      if (!response.ok) {
        throw new Error("Unable to retrieve routes");
      }

      const data = await response.json();

      for (const route of data.data.list) {
        routes.push({
          id: route.id,
          name: route.shortName,
          description: route.longName,
        });
      }
    }

    res.json(routes);
  } catch (error) {
    res.status(502).json({
      error: error.message,
    });
  }
});

// Commute planning and automated Gmail reminders
let reminderTimers = [];

app.post("/plan-commute", async (req, res) => {
  try {
    const {
      route,
      stop,
      destinationStop,
      desiredArrival,
      preparationTime,
      walkingTime,
      busRideTime,
    } = req.body;

    const minute = 60000;
    const buffer = 2;
    const demoMode = true;

    const deadline = new Date(desiredArrival).getTime();

    const durations = [preparationTime, walkingTime, busRideTime];

    // Validate the user's information
    if (
      !route ||
      !stop ||
      !destinationStop ||
      stop === destinationStop ||
      !Number.isFinite(deadline) ||
      deadline <= Date.now() ||
      deadline - Date.now() > 86400000 ||
      durations.some((t) => !Number.isFinite(t) || t < 0 || t > 180) ||
      busRideTime === 0
    ) {
      return res.status(400).json({
        error: "Please enter valid commute information for the next 24 hours.",
      });
    }

    // Request upcoming buses and their upcoming stops
    const url = `${SIRI_URL}?key=${API_KEY}&OperatorRef=MTA&MonitoringRef=${encodeURIComponent(stop)}&LineRef=${encodeURIComponent(route)}&StopMonitoringDetailLevel=calls`;

    const response = await fetch(url, {
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      throw new Error("Unable to retrieve bus information");
    }

    const data = await response.json();

    const visits =
      data.Siri.ServiceDelivery.StopMonitoringDelivery[0]?.MonitoredStopVisit ||
      [];

    const possibleBuses = [];

    // Check each upcoming bus
    for (const visit of visits) {
      const journey = visit.MonitoredVehicleJourney;
      const call = journey.MonitoredCall;

      if (!call?.ExpectedArrivalTime || call.ArrivalStatus === "cancelled") {
        continue;
      }

      // Check the order of the upcoming bus stops
      const upcomingStops = journey.OnwardCalls?.OnwardCall || [];

      const boardingIndex = upcomingStops.findIndex(
        (item) => item.StopPointRef === `MTA_${stop}`,
      );

      const destinationIndex = upcomingStops.findIndex(
        (item) => item.StopPointRef === `MTA_${destinationStop}`,
      );

      // Skip buses that cannot be verified to serve
      // the destination after the boarding stop
      if (boardingIndex === -1 || destinationIndex <= boardingIndex) {
        continue;
      }

      const busArrival = new Date(call.ExpectedArrivalTime).getTime();

      // Time to leave home
      const leaveTime = busArrival - (walkingTime + buffer) * minute;

      // Time to start getting ready
      const readyTime = leaveTime - preparationTime * minute;

      // Estimated arrival at the destination stop
      const destinationArrival = busArrival + busRideTime * minute;

      // Check if the user can catch this bus
      // and reach the destination on time
      if (readyTime >= Date.now() && destinationArrival <= deadline) {
        possibleBuses.push({
          busArrival,
          leaveTime,
          readyTime,
          destinationArrival,
        });
      }
    }

    // Select the earliest suitable bus
    possibleBuses.sort((a, b) => a.busArrival - b.busArrival);

    let selectedBus = possibleBuses[0];

    if (!selectedBus && demoMode) {
      const readyTime = Date.now() + 5000;
      const leaveTime = readyTime + preparationTime * minute;
      const busArrival = leaveTime + (walkingTime + buffer) * minute;

      selectedBus = {
        readyTime,
        leaveTime,
        busArrival,
        destinationArrival: busArrival + busRideTime * minute,
        simulated: true,
      };

      console.log("DEMO MODE: Using simulated bus arrival");
    }
    if (!selectedBus) {
      return res.status(409).json({
        error:
          "No suitable on-time bus found in the current predictions. Please try again shortly.",
      });
    }

    // Cancel previously scheduled reminders// Cancel previously scheduled reminders
    for (const timer of reminderTimers) {
      clearTimeout(timer);
    }

    reminderTimers = [];

    // Schedule the preparation reminder
    const readyTimer = setTimeout(
      () => {
        sendEmail(
          "Time to get ready!",
          "It's time to prepare for your commute.",
        ).catch(console.error);
      },
      Math.max(0, selectedBus.readyTime - Date.now()),
    );

    // Schedule the departure reminder
    const leaveTimer = setTimeout(
      () => {
        sendEmail(
          "Time to leave!",
          "It's time to walk to your bus stop.",
        ).catch(console.error);
      },
      Math.max(0, selectedBus.leaveTime - Date.now()),
    );

    reminderTimers.push(readyTimer, leaveTimer);

    res.json({
      message: "Your commute reminders have been scheduled!",
      ...selectedBus,
      minutesEarly: Math.floor(
        (deadline - selectedBus.destinationArrival) / minute,
      ),
    });
  } catch (error) {
    res.status(500).json({
      error: error.message,
    });
  }
});

// Start the server
const server = app.listen(4000, "127.0.0.1");

server.on("listening", () => {
  console.log("Server running at http://127.0.0.1:4000");
});

server.on("error", (error) => {
  console.log("Server error:", error.message);
});
