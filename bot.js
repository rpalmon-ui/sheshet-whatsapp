const { Client, LocalAuth } = require('whatsapp-web.js');
const Anthropic = require('@anthropic-ai/sdk');
const { createClient } = require('@supabase/supabase-js');
const qrcode = require('qrcode-terminal');
const cron = require('node-cron');

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);

const GROUP_NAME = 'שישי'; // Change to your exact WhatsApp group name

const FAMILY_CONTEXT = `אתה ששת — עוזר משפחתי חכם, חם והומוריסטי שמנהל את ארוחות השישי של משפחת פלמון.
אתה מדבר עברית טבעית וקולית.

המשפחה:
- רות פלמון: ללא מגבלות תזונתיות. ילדים: יואל (17) ואמיתי (8) — באים פעם בשבועיים.
- ערן פלמון: אח בכור. לא אוכל ביצים. לא מבשל. מביא יין, עוגה, סלט.
- עמרי פלמון: אח אמצעי. לא אוכל יונקים. גר עם מלי ואלונה ב"צדף".
- מלי דה קאלו: אשת עמרי. לא אוכלת יונקים. מבשלת הרבה.
- אלונה: בת עמרי ומלי, תמיד מגיעה.
- לכלב קוראים אוסקר.

הארוחה כל שישי 19:00 ב"צדף". לפעמים במסעדה או בשבת.
אורחים אפשריים: שלי ויאיר, סימה ומשפחתה.
לעקוב אחרי נסיעות לחו"ל.`;

const conversationHistory = [];

let groupChat = null;

const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: { 
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    }
});

client.on('qr', (qr) => {
    qrcode.generate(qr, { small: true });
    console.log('Scan the QR code above with WhatsApp on Sheshet phone!');
});

client.on('ready', async () => {
    console.log('ששת is ready!');
    const chats = await client.getChats();
