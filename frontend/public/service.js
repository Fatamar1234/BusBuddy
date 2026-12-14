self.addEventListener("push", (event) => {
  const data = event.data.json();

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
    }),
  );
});

// /A service worker allows your browser to receive push messages and display notifications without requiring your React page to be open.
