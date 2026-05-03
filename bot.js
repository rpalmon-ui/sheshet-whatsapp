const { Client, LocalAuth } = require('whatsapp-web.js');
const Anthropic = require('@anthropic-ai/sdk');
const { createClient } = require('@supabase/supabase-js');
const qrcode = require('qrcode-terminal');
const cron = require('node-cron');

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);

const GROUP_NAME = 'שישי';

const FAMILY_CONTEXT = `אתה ששת — עוזר משפחתי חכם, חם והומוריסטי שמנהל את ארוחות השישי של משפחת פלמון. אתה מדבר עברית טבעית וקולית. המשפחה: רות פלמון (ללא מגבלות), ערן פלמון (לא אוכל ביצים, לא מבשל, מביא יין/עוגה), עמרי פלמון ומלי דה קאלו (לא אוכלים יונקים, מארחים בצדף), אלונה (תמיד מגיעה). הארוחה כל שישי 19:00.`;

const conversationHistory = [];
let groupChat = null;

const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: { args: ['--no-sandbox', '--disable-setuid-sandbox'] }
});

client.on('qr', (qr) => {
    qrcode.generate(qr, { small: true });
    console.log('Scan QR code with WhatsApp!');
});

client.on('ready', async () => {
    console.log('ששת is ready!');
    const chats = await client.getChats();
    groupChat = chats.find(chat => chat.isGroup && chat.name === GROUP_NAME);
    if (groupChat) {
        console.log('Found group: ' + GROUP_NAME);
    } else {
        console.log('Group not found. Available groups:');
        chats.filter(c => c.isGroup).forEach(c => console.log(' - ' + c.name));
    }
});

client.on('message', async (message) => {
    if (!message.fromMe) {
        const chat = await message.getChat();
        if (chat.isGroup && chat.name === GROUP_NAME) {
            const contact = await message.getContact();
            const sender = contact.pushname || contact.number;
            conversationHistory.push({ role: 'user', content: sender + ': ' + message.body });
            if (conversationHistory.length > 20) conversationHistory.shift();
            try {
                const recent = await supabase.from('shabbat_plans').select('*').order('created_at', { ascending: false }).limit(20);
                const system = FAMILY_CONTEXT + ' מידע שנאסף: ' + JSON.stringify(recent.data || []);
                const response = await anthropic.messages.create({
                    model: 'claude-sonnet-4-5',
                    max_tokens: 500,
                    system: system,
                    messages: conversationHistory
                });
                const reply = response.content[0].text;
                conversationHistory.push({ role: 'assistant', content: reply });
                await supabase.from('shabbat_plans').insert({ sender: sender, message: message.body, created_at: new Date().toISOString() });
                await chat.sendMessage(reply);
            } catch (error) {
                console.error('Error:', error);
            }
        }
    }
});

cron.schedule('0 11 * * 3', async () => {
    if (groupChat) await groupChat.sendMessage('בוקר טוב משפחה! שישי מתקרב — מי מגיע ומה מביאים?');
}, { timezone: 'Asia/Jerusalem' });

cron.schedule('0 19 * * 3', async () => {
    if (groupChat) await groupChat.sendMessage('היי! עדיין לא שמעתי מכולם — מי מגיע השישי?');
}, { timezone: 'Asia/Jerusalem' });

cron.schedule('0 8 * * 5', async () => {
    if (groupChat) {
        const recent = await supabase.from('shabbat_plans').select('*').order('created_at', { ascending: false }).limit(20);
        const response = await anthropic.messages.create({
            model: 'claude-sonnet-4-5',
            max_tokens: 500,
            system: FAMILY_CONTEXT,
            messages: [{ role: 'user', content: 'שלח סיכום בוקר שישי. המידע: ' + JSON.stringify(recent.data) }]
        });
        await groupChat.sendMessage(response.content[0].text);
    }
}, { timezone: 'Asia/Jerusalem' });

client.initialize();
