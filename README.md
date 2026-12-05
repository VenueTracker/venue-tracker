# Venue Tracker

Persönliche Web-App für unterwegs: Venues mit allen Einsätzen und Produktionen, Hotels, Restaurants, Waschsalons & Co. – auf einer dunklen OpenStreetMap-Karte.

- Login mit E-Mail (Supabase Auth), jeder sieht nur seine eigenen Daten (Row Level Security)
- Karte: Leaflet + OpenStreetMap/CARTO, Adresssuche über Nominatim
- „In der Nähe“ per GPS, Tour-Routen pro Produktion
- Offline-fähig (Service Worker), installierbar auf dem Home-Bildschirm

Läuft komplett statisch auf GitHub Pages: https://venuetracker.github.io/venue-tracker/
