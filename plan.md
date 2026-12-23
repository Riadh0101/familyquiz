# Basira Family Quiz - Plan (2026-12-23)

## What was wrong with the old app
1. **Nobody could play.** The live app had 0 questions and 0 players. You had to write every question yourself first.
2. **It was a form, not a game.** All questions on one page, one "Submit" button, no timer, no sound, no winner. Only the admin saw the ranking.
3. **Not together.** Nothing happened at the same moment on two phones.
4. **Hard to enter.** Username + password (name + 123). The login page showed an "admin / admin123" text to everybody.
5. **Bug:** a new name with a wrong password was still saved as a new user.
6. **Not safe:** no limit on wrong admin passwords, known default password and secret in the code.
7. **Needed other websites** (Bootstrap CDN) to look right. English only.
8. A question could not be changed, only deleted.

## What the family gets
| | |
|---|---|
| **Play together** | One person starts. The others scan a QR code and play on their phones. Works with or without a TV. |
| **Play alone** | 10 questions on any topic, any time. |
| **Quiz of the day** | The same 7 questions for the whole family, one try per day, with a ranking. |
| **Ready questions** | A big bank in English, Arabic and French. Each phone shows its own language in the same game. |
| **Fair for all ages** | Kids get only 2 answers to choose from. Relaxed speed for grandparents. A button reads the question aloud. |
| **Round types** | Normal questions, flags and pictures, "guess the number" (closest wins), "family vote" (who in the family...?). |
| **Our own questions** | Admin area: write, change, switch off questions, with family photos. |
| **Family ranking** | Trophies and points, this week and all time. |

## Decisions of the owner
- Live game + solo play.
- Name + character, no password. Only the admin area has a password.
- English, Arabic, French.
- Go live after the tests pass, with a backup first.

## How it is built
- **Server:** Python (Starlette + WebSocket), one process, SQLite. The server decides time, points and right answers. Phones never receive the right answer before the end of the question.
- **Pages:** plain HTML, CSS and JavaScript. No build step. Fonts, flags and sounds are inside the app, no other website is needed.
- **Look:** a family living room. Every player is an animal on the sofa. Four answers = star, moon, heart, leaf (shape + colour, so colour-blind people can play too).

## Steps
1. Review, research, decisions
2. Question bank and server
3. Screens: home, lobby, game, podium, solo, daily, ranking, admin
4. Tests: server rules, full games with several phones, three languages, phone and TV pictures
5. Backup, go live, check live
6. Notes, way back

## Status
Live since 23/12/2026. Open points are in todo.md, daily use and the way back in notes.md.
