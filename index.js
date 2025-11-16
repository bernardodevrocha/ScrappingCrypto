require('dotenv').config();
const axios = require("axios");
const nodemailer = require("nodemailer");
const cron = require("node-cron");

const CRYPTO_ID= process.env.CRYPTO_ID || 'bitcoin'
const CURRENCY= process.env.CURRENCY || 'usd'
const TARGET_PRICE= Number(process.env.TARGET_PRICE || '60000')
const DIRECTION = process.env.DIRECTION == 'below' ? 'below' : 'above'

let alreadyNotified = false;
 
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT) || 587,
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  }
});

async function fetchPrice(){
  const url = "https://api.coingecko.com/api/v3/simple/price";

  const response = await axios.get(url, {
    params:{
      ids: CRYPTO_ID,
      vs_currencies: CURRENCY
    }
  })

  const data = response.data;

  if(!data[CRYPTO_ID] || data[CRYPTO_ID][CURRENCY] === undefined){
    throw new Error("Moeda ou currency inválidos!!!");
  }

  return Number(data[CRYPTO_ID][CURRENCY]);
}

async function sendEmail(price){
  const directionText = DIRECTION === 'above' ? 'ACIMA' : 'ABAIXO';

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: process.env.EMAIL_TO,
    subject: `Alerta de preço das CriptoMoedas ${CRYPTO_ID.toUpperCase()}`,
    text: `O preço de ${CRYPTO_ID} está ${directionText} de ${TARGET_PRICE} ${CURRENCY.toUpperCase()}.
    Preço atual: ${price} ${CURRENCY.toUpperCase()}`
  }

  await transporter.sendMail(mailOptions);
  console.log("📧 Email enviado com sucesso!");
}

async function checkPrice(){
   try{
    const price = await fetchPrice();
    console.log(`[${new Date().toLocaleTimeString()}]${CRYPTO_ID}`);

    let conditionMet = false;

    if(DIRECTION === 'above'){
      conditionMet = price >= TARGET_PRICE;
    } else{
      conditionMet = price <= TARGET_PRICE;      
    }

    if(conditionMet && !alreadyNotified){
      await sendEmail(price);
      alreadyNotified = true;
    }
  } catch(err){
    console.error("Erro ao enviar atualizações: ", err.message);
  }
}

console.log("Iniciando alerta de criptomoeda...");
console.log(`Monitorando ${CRYPTO_ID} EM ${CURRENCY}, alvo ${DIRECTION} de ${TARGET_PRICE}. \n`);

cron.schedule("*/5 * * * *", checkPrice);

checkPrice();