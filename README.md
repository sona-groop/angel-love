# Angel Love

Be a single mom or a single dad, and adopt. A game for blind and sighted players, with Piper voices and real recorded sounds.

By Carol and Josh (jhdrummer3).

Play in a web browser, on an iPhone too: https://sona-groop.github.io/angel-love/

## How a family begins

- Say if you are a single mom or a single dad.
- Bring home a newborn baby from the hospital, on the very first day. One baby, twins or triplets. Girls, boys, or a surprise. Choose the skin, hair and eyes, or be surprised. You give the names, and you learn to use the car seat.
- Or go to Sunny Hill, the orphanage. Fill out the adoption form, answer Mrs. Hart's questions, and meet babies, toddlers and bigger children. Brothers and sisters stay together.
- You can adopt more later, up to eight children.

## Every day

- Feed, burp, change diapers, give baths, dress, cuddle, sing, read and rock your child to sleep, step by step.
- When a child cries, there is a clue. Find out what is wrong.
- Every child has a closet and a dresser full of clothes, a stocked nursery and a full toy box.
- Children grow from newborn to nine years old, with milestones and birthdays. You can also turn growing off.
- The daily report asks about your child's day, what you did, and how you felt. It is kept in the baby book.
- Five easy daily goals, a daily quest and a daily gift. What you already did today counts for the quest too.

## The Game Room

Thirteen games that never hurry, for blind and sighted players. Three are card games with one, two or three bots who have voices of their own: Go Fish, Rainbow Cards (match a color or a number) and Stack Race (count from 1 to 12). The others are: Parent Trivia with 72 questions in six groups, a matching game with sounds or with things that go together, whose sound is it, pack the diaper bag, the baby band, safe or not safe, what would you do, finish the rhyme, shopping with coins, and a hidden picture game with six pictures, 30 levels and free play. There, nine places are the nine number keys, things peek out in the drawing, and Grandma says what she can see of them. The questions are spoken by recorded voices, the answers are read aloud, and every game has a picture. Best scores are kept.

## Going out

A shopping center with clothes, toys, furniture, food and a pet shop. The doctor, the vet, the park, the zoo, the beach, a petting farm, the library, music class, the swimming pool, a play group, a photo studio and Grandma's house.

## Pets

A puppy, a dog, a kitten or a cat, up to four, with the names you choose. Feed them, walk, play fetch, chase the string, play hide and seek, run an obstacle course, teach ten tricks, brush, bathe, dress up, visit the pet park, and let them play with your child.

## Accessible

- Everything works with the number keys, with Tab and Enter, with a screen reader, and by touch.
- The little games are played by ear, left, middle and right, and have arrows and words on the screen too. You choose the speed, or turn the clock off.
- Large text and high contrast.
- Keys: B how is everybody, G goals, M money, T time and weather, N next child, R hear again, F1 help.

## Saving

Make a profile, with a password if you want. The game saves after every choice. Backup codes bring your family to another device. Nothing is sent anywhere.

## Install

- Sona, NixOS or any Linux: `curl -fsSL https://raw.githubusercontent.com/sona-groop/angel-love/main/scripts/build-linux.sh | bash`
- Or download AngelLove-Linux-Installer.sh from the releases page, and run: bash AngelLove-Linux-Installer.sh
- Windows: AngelLove-Setup.exe from the releases page.
- Android: AngelLove.apk from the releases page.
- Build the others yourself: `windows/build.sh`, and `cd mobile/android && nix-shell sdk.nix --run ./build.sh`

## Tests

`node tests/test_family.js`, `electron tests/web_smoke.js`, and `ANGEL_LOVE_SELFTEST=1 angel-love` on a hidden display.

## Credits

The voices: Piper, with the voice model en_US-libritts_r-medium, CC BY 4.0. See `www/voices/SOURCES.md`.
The sounds: real recordings, free to share. See `www/sfx/SOURCES.md`.

This is a game, not medical advice.

## License

Copyright (C) 2026 Carol and Josh (jhdrummer3). Free software under the GNU Affero General Public License, version 3 or later. See LICENSE. Some sounds have Creative Commons licenses of their own, listed in SOURCES.md.
