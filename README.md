BusBuddy
This is a web application that automates commute planning using real-time MTA bus arrival predictions. It helps commuters determine when to get ready, leave home, and catch their bus based on their desired arrival time.

The goal of this project is to reduce anxiety when getting ready.

Some of the features that are included are:
- Real-time MTA bus arrival predictions
- Bus route, departure stop, and destination stop selection
- Personalized commute planning based on desired arrival time
- Automated calculation of preparation and departure times
- Automated email reminders

For the frontend, I used JavaScript and React for the UI. 

As for the backend, I used Node.js and Express.js

As for the API, I used MTA Bus Time API, and SIRI Stop Monitoring. To get your own API code, go to https://register.developer.obanyc.com/, and it will immediately give you one, and you can put it in your env. file

To connect my Gmail, I used Nodemailer. To use that, I used  https://myaccount.google.com/apppasswords, which basically gets you a code that helps you connect your email. You put that in the same .env file as the API and keep that file secured; otherwise, your Gmail and the MTA code specific to you can be exposed. 

How does the application works?
1. The user selects a bus route, departure stop, and destination stop.
2. The user enters their desired arrival time and estimated preparation and travel durations.
3. The backend retrieves real-time bus arrival predictions from the MTA API.
4. The application identifies a suitable bus and generates a personalized commute schedule.
5. Email reminders notify the user when it is time to get ready and leave home.



How to set up the .env file:
MTA_API =api
user_sending=email
gmail_app_code=code
recipient=email_of_your_choice


