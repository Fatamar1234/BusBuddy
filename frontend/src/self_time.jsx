import { useState } from "react";

function DepartureAssistant({ route, stop, destinationStop }) {
  const [desiredArrival, setDesiredArrival] = useState("");
  const [preparationTime, setPreparationTime] = useState(30);
  const [walkingTime, setWalkingTime] = useState(5);
  const [busRideTime, setBusRideTime] = useState(25);

  const [plan, setPlan] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function planCommute(event) {
    event.preventDefault();

    setLoading(true);
    setPlan(null);
    setMessage("Finding the right bus for you...");

    try {
      const response = await fetch("/api/plan-commute", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          route,
          stop,
          destinationStop,
          desiredArrival: new Date(desiredArrival).toISOString(),
          preparationTime,
          walkingTime,
          busRideTime,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error);
      }

      setPlan(data);
      setMessage(data.message);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  function formatTime(time) {
    return new Date(time).toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
  }

  return (
    <section className="ticket automation">
      <h3>YOUR PERSONAL COMMUTE PLAN</h3>
      <hr />

      <form onSubmit={planCommute}>
        <label>What time do you need to get there by?</label>
        <input
          type="datetime-local"
          required
          value={desiredArrival}
          onChange={(e) => setDesiredArrival(e.target.value)}
        />

        <label>How long does it take you to get ready?</label>
        <input
          type="number"
          min="0"
          max="180"
          required
          value={preparationTime}
          onChange={(e) => setPreparationTime(Number(e.target.value))}
        />

        <label>Walking time to your bus stop (minutes)</label>
        <input
          type="number"
          min="0"
          max="180"
          required
          value={walkingTime}
          onChange={(e) => setWalkingTime(Number(e.target.value))}
        />

        <label>Estimated bus ride (minutes)</label>
        <input
          type="number"
          min="1"
          max="180"
          required
          value={busRideTime}
          onChange={(e) => setBusRideTime(Number(e.target.value))}
        />

        <p>Includes a 2-minute safety buffer.</p>

        <button disabled={!route || !stop || !destinationStop || loading}>
          {loading ? "Planning..." : "Activate My Commute"}
        </button>
      </form>

      <p>{message}</p>

      {plan && (
        <div className="departure-countdown">
          <h3>
            {plan.minutesEarly < 0
              ? "YOU MAY BE RUNNING LATE!"
              : "YOU'RE ON TRACK!"}
          </h3>

          <p>Get ready: {formatTime(plan.readyTime)}</p>
          <p>Leave home: {formatTime(plan.leaveTime)}</p>
          <p>Catch bus: {formatTime(plan.busArrival)}</p>
          <p>Reach destination: {formatTime(plan.destinationArrival)}</p>

          <hr />

          <p>
            {plan.minutesEarly < 0
              ? `${Math.abs(plan.minutesEarly)} minutes late.`
              : plan.minutesEarly === 0
                ? "Arriving on time."
                : `${plan.minutesEarly} minutes ahead of schedule.`}
          </p>
          <strong>Both email reminders are scheduled!</strong>
        </div>
      )}
    </section>
  );
}

export default DepartureAssistant;
//older version
