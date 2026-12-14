import { useState, useEffect } from "react";
import DepartureAssistant from "./self_time.jsx";
import "./App.css";

function App() {
  const [routes, setRoutes] = useState([]);
  const [stops, setStops] = useState([]);
  const [arrivals, setArrivals] = useState([]);

  const [route, setRoute] = useState("");
  const [stop, setStop] = useState("");
  const [destinationStop, setDestinationStop] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  // Get all bus routes when the website opens
  useEffect(() => {
    fetch("/api/routes")
      .then((res) => {
        if (!res.ok) throw new Error("Unable to load routes");
        return res.json();
      })
      .then((data) => setRoutes(data))
      .catch((err) => setError(err.message));
  }, []);

  // Get bus stops whenever the user selects a bus
  useEffect(() => {
    if (!route) return;

    const controller = new AbortController();

    fetch(`/api/bus?route=${encodeURIComponent(route)}`, {
      signal: controller.signal,
    })
      .then((res) => {
        if (!res.ok) throw new Error("Unable to load stops");
        return res.json();
      })
      .then((data) => setStops(data))
      .catch((err) => {
        if (err.name !== "AbortError") setError(err.message);
      });

    return () => controller.abort();
  }, [route]);

  // Get real-time bus arrivals
  async function findBus() {
    setError("");
    setLoading(true);
    setSearched(false);
    setArrivals([]);

    try {
      const response = await fetch(
        `/api/arrivals?route=${encodeURIComponent(route)}&stop=${encodeURIComponent(stop)}`,
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to find buses");
      }

      setArrivals(data);
      setSearched(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="app">
      <nav className="navbar">
        <h1>BusBuddy!</h1>
        <span>EST. 2026 · NYC</span>
      </nav>

      <section className="hero">
        <p className="subtitle">YOUR DAILY COMMUTE COMPANION</p>

        <h2>
          Life moves.
          <br />
          So should you.
        </h2>

        <p>A little less waiting. A little more living.</p>
      </section>

      <section className="ticket">
        <h3>YOUR DAILY COMMUTE TICKET</h3>
        <hr />

        <label htmlFor="route">Select your bus</label>

        <select
          id="route"
          value={route}
          disabled={loading}
          onChange={(e) => {
            setRoute(e.target.value);
            setStop("");
            setDestinationStop("");
            setStops([]);
            setArrivals([]);
            setSearched(false);
            setError("");
          }}
        >
          <option value="">Choose a bus</option>

          {routes.map((bus) => (
            <option key={bus.id} value={bus.id}>
              {bus.name} — {bus.description}
            </option>
          ))}
        </select>

        <label htmlFor="stop">Where are you getting on?</label>
        <select
          id="stop"
          value={stop}
          disabled={!route || loading}
          onChange={(e) => {
            setStop(e.target.value);
            setDestinationStop("");
            setArrivals([]);
            setSearched(false);
          }}
        >
          <option value="">Choose a stop</option>

          {stops.map((busStop) => (
            <option key={busStop.id} value={busStop.code}>
              {busStop.name} — {busStop.direction}
            </option>
          ))}
        </select>
        <label htmlFor="destinationStop">Where are you getting off?</label>

        <select
          id="destinationStop"
          value={destinationStop}
          disabled={!stop || loading}
          onChange={(e) => {
            setDestinationStop(e.target.value);
          }}
        >
          <option value="">Choose your destination stop</option>

          {stops
            .filter((busStop) => busStop.code !== stop)
            .map((busStop) => (
              <option key={busStop.id} value={busStop.code}>
                {busStop.name} — {busStop.direction}
              </option>
            ))}
        </select>

        <button onClick={findBus} disabled={!route || !stop || loading}>
          {loading ? "Finding your bus..." : "Find my bus"}
        </button>

        {error && <p className="error">{error}</p>}
      </section>

      {searched && (
        <section className="results">
          <h3>YOUR UPCOMING BUSES</h3>

          {arrivals.length === 0 && <p>No upcoming arrivals found.</p>}

          {arrivals.map((bus, index) => (
            <div className="arrival" key={index}>
              <div>
                <h2>{bus.route}</h2>
                <p>{bus.destination}</p>
              </div>

              <strong>
                {Math.max(
                  0,
                  Math.ceil((new Date(bus.arrivalTime) - new Date()) / 60000),
                )}{" "}
                min
              </strong>
            </div>
          ))}
        </section>
      )}
      <DepartureAssistant
        route={route}
        stop={stop}
        destinationStop={destinationStop}
      />
      <footer>Made for the everyday New Yorker. ♡</footer>
    </div>
  );
}

export default App;
