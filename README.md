# Mobile Banking System

**Mobile Banking System lets you send money between sample accounts, use a cash machine and look back at your balance on any day.**

### [Open the live website](https://scarlet-rave.github.io/Mobile-Banking-System/)

No installation or account is required, and your changes stay in your browser.

Choose a person, enter an amount and slide the kite to send it. Then open the other account to see the money arrive. The website opens with sample data, so you can try it immediately.

> Improved version, built in 2026. The original was an Undergraduate group project completed in November 2023.

## Screenshots

The screenshots use sample data.

![The Send page, with the balance, the people and the number pad](docs/screenshots/send.png)

![The History page, showing the balance on every day as a line](docs/screenshots/history.png)

![The Cash page, with a deposit ready to be made](docs/screenshots/cash.png)

## Main features

- Sends money between accounts, with an optional note
- Deposits and withdraws pretend cash
- Draws your balance as a line, so you can see how much you had on any day
- Lists every transaction for the last 30 days, 90 days or your own dates
- Gives a receipt for each transaction, which you can print
- Sets a daily limit for sending and withdrawing
- Opens new accounts without a password

## How to use it

1. Open the website, choose a person and enter an amount.
2. Slide the kite to the right. You can also tap it twice, or press Enter on a keyboard.
3. Click the name at the top right to open another account.
4. Open **History** and move along the line to look back.

## What is new in this version

The first version was a C++ program that ran in a text window. It offered registration, login, a balance, deposits, withdrawals and a history between two dates.

- **Added:** Transfers, receipts, notes, daily limits and the balance line.
- **Corrected:** Each page only uses the open account. Before, typing another username could change someone else's balance. Negative amounts are no longer accepted.
- **Removed:** Passwords, which the original saved as plain text. The sample accounts do not need them.

## Important notes

- This is a demonstration, not a bank. No real money is moved.
- Please do not enter real personal, bank or card details.
- All people, balances and transactions are invented.
- Your changes are saved in **one browser on one device**. Clearing the browser data removes them.

## Project structure

| Section | File Location |
| --- | --- |
| Colours and layout | `css/app.css` |
| Banking rules and limits | `js/rules.js` |
| Sample data | `js/sample.js` |
| Send page | `js/send.js` |
| Cash page | `js/cash.js` |
| History page and receipts | `js/history.js` |
| Accounts and More pages | `js/more.js` |
| Tests | `tests/` |

## Run the project locally

**Requirements:** Node.js 22 or newer.

```bash
git clone https://github.com/Scarlet-Rave/Mobile-Banking-System.git
cd Mobile-Banking-System
npm start
```

Then open http://localhost:4750 in your browser. Run `npm test` to test the banking rules.

To test the pages as well, run `npm install` once and then `npm run test:browser`. This requires Google Chrome.

Any change on the `main` branch updates the live website automatically.

**Built with:** HTML, CSS and JavaScript. Playwright is used for testing.

**Credits and usage:** The [Instrument Sans](fonts/InstrumentSans-OFL.txt) font is used under the SIL Open Font License. This project does not have an open-source license yet.
