// ======================================================
// Nepal Economic Distress Dashboard
// app.js
// ======================================================

const DEFAULTS = {

    spread: -0.27,

    ca: 3.91,

    remit: 25.5,

    forex_cover: 11.0,

    gdp: 3.66,

    year: "2024"

};

// ------------------------------------------------------
// Elements
// ------------------------------------------------------

const spread = document.getElementById("spread");
const ca = document.getElementById("ca");
const remit = document.getElementById("remit");
const forex = document.getElementById("forex_cover");
const gdp = document.getElementById("gdp");
const year = document.getElementById("year");

const predictBtn = document.getElementById("predictBtn");
const resetBtn = document.getElementById("resetBtn");

const spreadValue = document.getElementById("spreadValue");
const caValue = document.getElementById("caValue");
const remitValue = document.getElementById("remitValue");
const forexValue = document.getElementById("forexValue");
const gdpValue = document.getElementById("gdpValue");

// ------------------------------------------------------
// Live Slider Values
// ------------------------------------------------------

function updateSliderValues(){

    spreadValue.innerText = Number(spread.value).toFixed(2);

    caValue.innerText = Number(ca.value).toFixed(2);

    remitValue.innerText = Number(remit.value).toFixed(2);

    forexValue.innerText = Number(forex.value).toFixed(1);

    gdpValue.innerText = Number(gdp.value).toFixed(2);

}

[spread,ca,remit,forex,gdp].forEach(slider=>{

    slider.addEventListener("input",updateSliderValues);

});

updateSliderValues();

// ------------------------------------------------------
// Reset
// ------------------------------------------------------

resetBtn.addEventListener("click",()=>{

    spread.value=DEFAULTS.spread;

    ca.value=DEFAULTS.ca;

    remit.value=DEFAULTS.remit;

    forex.value=DEFAULTS.forex_cover;

    gdp.value=DEFAULTS.gdp;

    year.value=DEFAULTS.year;

    updateSliderValues();

});

// ------------------------------------------------------
// Prediction
// ------------------------------------------------------

document
.getElementById("predictionForm")
.addEventListener("submit",predictScenario);

async function predictScenario(e){

    e.preventDefault();

    predictBtn.disabled=true;

    predictBtn.innerText="Analyzing...";

    const payload={

        inflation_spread:Number(spread.value),

        current_account:Number(ca.value),

        remittance_pct_gdp:Number(remit.value),

        forex_import_cover:Number(forex.value),

        t2_forex:Number(forex.value<7),

        gdp_growth:Number(gdp.value),

        year:year.value

    };

    try{

        const response=await fetch("/api/predict",{

            method:"POST",

            headers:{

                "Content-Type":"application/json"

            },

            body:JSON.stringify(payload)

        });

        const result=await response.json();

        if(!response.ok){

            throw new Error(result.error);

        }

        displayPrediction(result);

    }

    catch(err){

        alert(err.message);

        console.error(err);

    }

    finally{

        predictBtn.disabled=false;

        predictBtn.innerText="Analyze Scenario";

    }

}
// ======================================================
// Display Prediction
// ======================================================

function displayPrediction(result){

    document.getElementById("resultYear").innerText=result.year;

    animateProbability(result.crisis_probability_pct);

    const cls=document.getElementById("classification");

    cls.innerText=result.classification;

    cls.classList.remove("stable","crisis","neutral");

    if(result.classification==="STABLE"){

        cls.classList.add("stable");

    }

    else{

        cls.classList.add("crisis");

    }

    document.getElementById("riskFill").style.width=
        result.crisis_probability_pct+"%";

    drawShap(result.shap_contributions);

}

// ======================================================
// Animate Probability
// ======================================================

function animateProbability(target){

    const element=document.getElementById("probability");

    let current=0;

    const duration=700;

    const step=20;

    const increment=target/(duration/step);

    const timer=setInterval(()=>{

        current+=increment;

        if(current>=target){

            current=target;

            clearInterval(timer);

        }

        element.innerText=current.toFixed(1)+"%";

    },step);

}

// ======================================================
// Draw SHAP
// ======================================================

function drawShap(shap){

    const mapping={

        nepal_india_inflation_spread_lag1:[
            "bar_inflation",
            "value_inflation"
        ],

        current_account_lag1:[
            "bar_ca",
            "value_ca"
        ],

        remittance_pct_gdp_lag1:[
            "bar_remit",
            "value_remit"
        ],

        t2_forex_lag1:[
            "bar_forex",
            "value_forex"
        ],

        gdp_growth_lag1:[
            "bar_gdp",
            "value_gdp"
        ]

    };

    const values=Object.values(shap);

    const max=Math.max(...values.map(v=>Math.abs(v)),1);

    Object.entries(mapping).forEach(([feature,ids])=>{

        const value=shap[feature];

        const width=(Math.abs(value)/max)*100;

        const bar=document.getElementById(ids[0]);

        const text=document.getElementById(ids[1]);

        bar.style.width=width+"%";

        if(value>=0){

            bar.classList.remove("stable");

            bar.classList.add("crisis");

        }

        else{

            bar.classList.remove("crisis");

            bar.classList.add("stable");

        }

        text.innerText=value.toFixed(4);

    });

}

// ======================================================
// Initial State
// ======================================================

document.getElementById("probability").innerText="--";

document.getElementById("classification").innerText=
    "Awaiting Prediction";

document.getElementById("riskFill").style.width="0%";