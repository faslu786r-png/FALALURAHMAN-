<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/c40793b8-6fff-4c98-8117-66068926de57

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Create a `.env` file and set `ANTHROPIC_API_KEY` to your [Claude API key](https://platform.claude.com). Without it, the AI features show mock answers.
3. Run the app:
   `npm run dev`

## Telegram bot

The `bot/` folder has a Telegram bot for CyberAI Academy. It can:

- `/courses` – list the courses and lessons from `src/data/courses.ts`
- `/quiz` – ask a certification practice question with answer buttons, then explain the answer
- `/ask <question>`, or any plain message – answer with the AI security tutor (Claude)
- `/reset` – forget the conversation with the tutor

### Run the bot

1. In Telegram, message **@BotFather**, send `/newbot`, and copy the token it gives you.
2. Create a `.env` file (it is ignored by git) and add:
   ```
   TELEGRAM_BOT_TOKEN="your-token-from-botfather"
   ANTHROPIC_API_KEY="your-claude-api-key"
   ```
   `ANTHROPIC_API_KEY` is optional: without it, `/courses` and `/quiz` still work, and the tutor says it isn't set up.
3. Optional: to keep the bot private, set `TELEGRAM_ALLOWED_CHAT_IDS` to a comma-separated list of chat IDs.
   A blocked user is told their chat ID, so send the bot a message to find yours.
4. Install dependencies and start the bot:
   ```
   npm install
   npm run bot
   ```

The bot uses long polling, so it only answers while `npm run bot` is running. Run it on a computer or server that stays on.
Run only one copy at a time: Telegram allows a single polling connection per bot.
