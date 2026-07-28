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

    year: "2025"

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
const clearHistoryBtn = document.getElementById("clearHistoryBtn");
const historyList = document.getElementById("historyList");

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
// Prediction History
// ------------------------------------------------------

function loadPredictionHistory(){

    try{

        const saved=localStorage.getItem("predictionHistory");

        return saved?JSON.parse(saved):[];

    }

    catch{

        return[];

    }

}

function savePredictionHistory(history){

    localStorage.setItem("predictionHistory",JSON.stringify(history));

    renderPredictionHistory(history);

}

function renderPredictionHistory(history=loadPredictionHistory()){

    if(!historyList){

        return;

    }

    if(!history.length){

        historyList.innerHTML=`<div class="history-empty">No saved predictions yet.</div>`;

        return;

    }

    const rows=history.slice(0,8).map(entry=>{

        const tone=(entry.classification||"").toUpperCase()==="STABLE"?"stable":((entry.classification||"").toUpperCase()==="WARNING"?"warning":"crisis");

        return `<div class="history-entry">

            <div class="history-meta">

                <div class="history-year">${entry.year}</div>

                <div class="history-prob">${Number(entry.probability).toFixed(1)}% probability</div>

            </div>

            <span class="history-pill ${tone}">${(entry.classification||"UNKNOWN").toUpperCase()}</span>

        </div>`;

    }).join("");

    historyList.innerHTML=rows;

}

function addPredictionToHistory(result){

    const history=loadPredictionHistory();

    history.unshift({

        year:result.year||year.value,

        probability:Number(result.crisis_probability_pct)||0,

        classification:String(result.classification||"UNKNOWN").toUpperCase()

    });

    history.splice(8);

    savePredictionHistory(history);

}

clearHistoryBtn?.addEventListener("click",()=>{

    localStorage.removeItem("predictionHistory");

    renderPredictionHistory([]);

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

        addPredictionToHistory(result);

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

function getStatusState(probability, classification){

    const value=Math.max(0,Math.min(100,Number(probability)||0));

    if(value>=70||/crisis/i.test(classification||"")){

        return{

            label:"Crisis",

            tone:"crisis",

            summary:"Urgent intervention is recommended."

        };

    }

    if(value>=35||/warning/i.test(classification||"")){

        return{

            label:"Warning",

            tone:"warning",

            summary:"Elevated distress signals require attention."

        };

    }

    return{

        label:"Stable",

        tone:"stable",

        summary:"Conditions appear broadly stable."

    };

}

function displayPrediction(result){

    document.getElementById("resultYear").innerText=result.year;

    const status=getStatusState(result.crisis_probability_pct,result.classification);

    const cls=document.getElementById("classification");

    cls.innerText=status.label;

    cls.classList.remove("stable","warning","crisis","neutral");

    cls.classList.add(status.tone);

    const riskFill=document.getElementById("riskFill");

    riskFill.classList.remove("stable","warning","crisis");

    riskFill.classList.add(status.tone);

    riskFill.style.width=Math.max(4,result.crisis_probability_pct)+"%";

    document.getElementById("riskText").innerText=
        Math.round(result.crisis_probability_pct)+"% risk";

    document.getElementById("riskDescription").innerText=status.summary;

    animateProbability(result.crisis_probability_pct);

    drawShap(result.shap_contributions);

}

// ======================================================
// Animate Probability
// ======================================================

function animateProbability(target){

    const element=document.getElementById("probability");

    let current=0;

    const duration=700;

    const step=16;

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

    const container=document.getElementById("shapContainer");

    if(!container){

        return;

    }

    const entries=Object.entries(shap||{}).map(([key,value])=>({

        key,

        value:Number(value)||0,

        label:(function(){

            const labels={

                nepal_india_inflation_spread_lag1:"Inflation spread",

                current_account_lag1:"Current account",

                remittance_pct_gdp_lag1:"Remittance",

                t2_forex_lag1:"Forex trigger",

                gdp_growth_lag1:"GDP growth"

            };

            return labels[key]||key.replace(/_/g," ");

        })()

    }));

    entries.sort((a,b)=>Math.abs(b.value)-Math.abs(a.value));

    if(entries.length===0){

        container.innerHTML=`<div class="shap-legend">

            <span class="legend-chip positive">Raises risk</span>

            <span class="legend-chip negative">Reduces risk</span>

        </div>

        <div class="shap-empty">Submit a scenario to view ranked feature contributions.</div>`;

        return;

    }

    const max=Math.max(...entries.map(item=>Math.abs(item.value)),1);

    const rows=entries.map(item=>{

        const absWidth=(Math.abs(item.value)/max)*100;

        const tone=item.value>=0?"positive":"negative";

        const sign=item.value>=0?"+":"";

        return `<div class="shap-row" title="${item.label}: ${item.value.toFixed(3)}">

            <div class="feature-name">${item.label}</div>

            <div class="shap-bar-track">

                <div class="shap-bar-fill ${tone}" style="width:${absWidth}%"></div>

            </div>

            <div class="feature-value ${tone}">${sign}${item.value.toFixed(3)}</div>

        </div>`;

    }).join("");

    container.innerHTML=`<div class="shap-legend">

        <span class="legend-chip positive">Raises risk</span>

        <span class="legend-chip negative">Reduces risk</span>

    </div>

    ${rows}`;

}

// ======================================================
// Initial State
// ======================================================

document.getElementById("probability").innerText="--";

document.getElementById("classification").innerText=
    "Awaiting Prediction";

document.getElementById("classification").className="classification neutral";

document.getElementById("riskFill").style.width="0%";
document.getElementById("riskFill").className="risk-fill";
document.getElementById("riskText").innerText="Ready";
document.getElementById("riskDescription").innerText=
    "Submit a scenario to view the distress outlook.";

renderPredictionHistory();