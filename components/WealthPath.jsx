"use client";
import { useState, useMemo } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Area, AreaChart, Legend, CartesianGrid } from "recharts";

/* ─── Financial Math Utilities ─── */
function compound(principal, monthlyAdd, annualRate, years) {
  const r = annualRate / 100 / 12;
  let balance = principal;
  const data = [{ year: 0, value: Math.round(principal) }];
  for (let y = 1; y <= years; y++) {
    for (let m = 0; m < 12; m++) {
      balance = balance * (1 + r) + monthlyAdd;
    }
    data.push({ year: y, value: Math.round(balance) });
  }
  return data;
}

function amortize(principal, annualRate, years) {
  const r = annualRate / 100 / 12;
  const n = years * 12;
  const payment = principal * (r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
  let balance = principal;
  let totalInterest = 0;
  let totalPrincipal = 0;
  const schedule = [{ year: 0, balance: Math.round(principal), equity: 0, interest: 0 }];
  for (let y = 1; y <= years; y++) {
    let yearInterest = 0;
    let yearPrincipal = 0;
    for (let m = 0; m < 12; m++) {
      const intPayment = balance * r;
      const prinPayment = payment - intPayment;
      yearInterest += intPayment;
      yearPrincipal += prinPayment;
      balance -= prinPayment;
    }
    totalInterest += yearInterest;
    totalPrincipal += yearPrincipal;
    schedule.push({
      year: y,
      balance: Math.round(Math.max(0, balance)),
      equity: Math.round(totalPrincipal),
      interest: Math.round(totalInterest),
    });
  }
  return { payment: Math.round(payment), schedule, totalInterest: Math.round(totalInterest) };
}

function fmtK(v) {
  if (Math.abs(v) >= 1000000) return "$" + (v / 1000000).toFixed(1) + "M";
  if (Math.abs(v) >= 1000) return "$" + (v / 1000).toFixed(0) + "K";
  return "$" + v.toFixed(0);
}

function fmt$(v) { return "$" + Math.round(v).toLocaleString(); }

/* ─── Shared Styles ─── */
const GOLD = "#D4A017";
const TEAL = "#2DD4BF";
const CORAL = "#FB7185";
const SLATE = "#94A3B8";
const BG = "#080C14";

const cardStyle = {
  background: "rgba(255,255,255,0.022)",
  border: "1px solid rgba(255,255,255,0.06)",
  borderRadius: "16px",
  padding: "20px",
};

const inputGroupStyle = { display: "flex", flexDirection: "column", gap: "4px" };
const labelStyle = { fontSize: "12px", color: "#64748B", fontWeight: 500, letterSpacing: "0.04em" };
const inputStyle = {
  background: "rgba(0,0,0,0.35)",
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: "10px",
  padding: "10px 12px",
  color: "#E2E8F0",
  fontSize: "15px",
  fontFamily: "'JetBrains Mono', monospace",
  fontWeight: 500,
  outline: "none",
  width: "100%",
  boxSizing: "border-box",
};

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div style={{
      background: "rgba(8,12,20,0.95)", border: "1px solid rgba(255,255,255,0.1)",
      borderRadius: "10px", padding: "10px 14px", fontSize: "12px",
      fontFamily: "'JetBrains Mono', monospace",
    }}>
      <div style={{ color: "#64748B", marginBottom: "6px" }}>Year {label}</div>
      {payload.map(function(p, i) {
        return (
          <div key={i} style={{ color: p.color, fontWeight: 600 }}>
            {p.name}: {fmtK(p.value)}
          </div>
        );
      })}
    </div>
  );
}

function InputField({ label, value, setValue, step }) {
  return (
    <div style={inputGroupStyle}>
      <label style={labelStyle}>{label}</label>
      <input
        type="number"
        value={value}
        step={step}
        onChange={function(e) { setValue(parseFloat(e.target.value) || 0); }}
        style={inputStyle}
      />
    </div>
  );
}

/* ─── SIMULATOR 1: Rent vs Buy ─── */
function RentVsBuy() {
  const [homePrice, setHomePrice] = useState(400000);
  const [downPct, setDownPct] = useState(20);
  const [mortgageRate, setMortgageRate] = useState(6.8);
  const [mortgageYears, setMortgageYears] = useState(30);
  const [monthlyRent, setMonthlyRent] = useState(2200);
  const [rentIncrease, setRentIncrease] = useState(3.5);
  const [homeAppreciation, setHomeAppreciation] = useState(3.5);
  const [investReturn, setInvestReturn] = useState(8);
  const [stayYears, setStayYears] = useState(10);

  const result = useMemo(function() {
    const downPayment = homePrice * downPct / 100;
    const loanAmount = homePrice - downPayment;
    const amort = amortize(loanAmount, mortgageRate, mortgageYears);
    const mortgage = amort.payment;
    const propertyTax = Math.round(homePrice * 0.012 / 12);
    const insurance = Math.round(homePrice * 0.004 / 12);
    const maintenance = Math.round(homePrice * 0.01 / 12);
    const totalBuyMonthly = mortgage + propertyTax + insurance + maintenance;

    const data = [];
    let rentInvestBal = downPayment;
    let currentRent = monthlyRent;
    let homeVal = homePrice;
    let loanBal = loanAmount;
    const mr = mortgageRate / 100 / 12;

    for (let y = 0; y <= stayYears; y++) {
      if (y === 0) {
        data.push({ year: 0, buy: Math.round(-downPayment), rent: Math.round(rentInvestBal) });
        continue;
      }
      for (let m = 0; m < 12; m++) {
        var intPmt = loanBal * mr;
        var prinPmt = mortgage - intPmt;
        loanBal = Math.max(0, loanBal - prinPmt);
        homeVal *= Math.pow(1 + homeAppreciation / 100, 1 / 12);

        var monthlySavings = totalBuyMonthly - currentRent;
        if (monthlySavings > 0) {
          rentInvestBal = rentInvestBal * (1 + investReturn / 100 / 12) + monthlySavings;
        } else {
          rentInvestBal = rentInvestBal * (1 + investReturn / 100 / 12);
        }
        currentRent *= Math.pow(1 + rentIncrease / 100, 1 / 12);
      }
      var buyWealth = homeVal - loanBal;
      data.push({ year: y, buy: Math.round(buyWealth), rent: Math.round(rentInvestBal) });
    }

    var finalBuy = data[data.length - 1].buy;
    var finalRent = data[data.length - 1].rent;
    var winner = finalBuy > finalRent ? "buy" : "rent";
    var diff = Math.abs(finalBuy - finalRent);

    return { data: data, mortgage: mortgage, totalBuyMonthly: totalBuyMonthly, downPayment: downPayment, finalBuy: finalBuy, finalRent: finalRent, winner: winner, diff: diff, propertyTax: propertyTax, insurance: insurance, maintenance: maintenance };
  }, [homePrice, downPct, mortgageRate, mortgageYears, monthlyRent, rentIncrease, homeAppreciation, investReturn, stayYears]);

  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(145px, 1fr))", gap: "10px", marginBottom: "20px" }}>
        <InputField label="Home Price" value={homePrice} setValue={setHomePrice} step={10000} />
        <InputField label="Down Payment %" value={downPct} setValue={setDownPct} step={1} />
        <InputField label="Mortgage Rate %" value={mortgageRate} setValue={setMortgageRate} step={0.1} />
        <InputField label="Loan Term (yrs)" value={mortgageYears} setValue={setMortgageYears} step={5} />
        <InputField label="Monthly Rent" value={monthlyRent} setValue={setMonthlyRent} step={100} />
        <InputField label="Rent Increase %/yr" value={rentIncrease} setValue={setRentIncrease} step={0.5} />
        <InputField label="Home Appreciation %" value={homeAppreciation} setValue={setHomeAppreciation} step={0.5} />
        <InputField label="Investment Return %" value={investReturn} setValue={setInvestReturn} step={0.5} />
        <InputField label="Years to Compare" value={stayYears} setValue={setStayYears} step={1} />
      </div>

      <div style={{
        ...cardStyle, textAlign: "center", marginBottom: "20px",
        background: result.winner === "buy"
          ? "linear-gradient(135deg, rgba(45,212,191,0.08), rgba(45,212,191,0.03))"
          : "linear-gradient(135deg, rgba(212,160,23,0.08), rgba(212,160,23,0.03))",
        borderColor: result.winner === "buy" ? "rgba(45,212,191,0.2)" : "rgba(212,160,23,0.2)",
      }}>
        <div style={{ fontSize: "13px", color: "#64748B", marginBottom: "6px", textTransform: "uppercase", letterSpacing: "0.08em" }}>
          Over {stayYears} years, you are better off
        </div>
        <div style={{
          fontSize: "clamp(28px, 4vw, 40px)", fontWeight: 700,
          color: result.winner === "buy" ? TEAL : GOLD,
          fontFamily: "'Outfit', sans-serif",
        }}>
          {result.winner === "buy" ? "🏠 Buying" : "🔑 Renting"}
        </div>
        <div style={{ fontSize: "15px", color: "#94A3B8", marginTop: "4px" }}>
          by <span style={{ color: "#E2E8F0", fontWeight: 700, fontFamily: "'JetBrains Mono', monospace" }}>{fmt$(result.diff)}</span> in net wealth
        </div>
      </div>

      <div style={{ ...cardStyle, marginBottom: "16px" }}>
        <div style={{ fontSize: "13px", color: "#64748B", marginBottom: "12px" }}>Wealth Accumulation Over Time</div>
        <ResponsiveContainer width="100%" height={260}>
          <AreaChart data={result.data}>
            <defs>
              <linearGradient id="buyGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={TEAL} stopOpacity={0.3} />
                <stop offset="100%" stopColor={TEAL} stopOpacity={0} />
              </linearGradient>
              <linearGradient id="rentGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={GOLD} stopOpacity={0.3} />
                <stop offset="100%" stopColor={GOLD} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
            <XAxis dataKey="year" tick={{ fill: "#475569", fontSize: 11 }} axisLine={{ stroke: "rgba(255,255,255,0.06)" }} />
            <YAxis tickFormatter={fmtK} tick={{ fill: "#475569", fontSize: 11 }} axisLine={{ stroke: "rgba(255,255,255,0.06)" }} width={55} />
            <Tooltip content={CustomTooltip} />
            <Area type="monotone" dataKey="buy" name="Buy (Equity)" stroke={TEAL} fill="url(#buyGrad)" strokeWidth={2.5} dot={false} />
            <Area type="monotone" dataKey="rent" name="Rent (Investments)" stroke={GOLD} fill="url(#rentGrad)" strokeWidth={2.5} dot={false} />
            <Legend wrapperStyle={{ fontSize: "12px", color: "#94A3B8" }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
        <div style={cardStyle}>
          <div style={{ fontSize: "12px", color: TEAL, marginBottom: "8px", fontWeight: 600 }}>🏠 Monthly Buy Cost</div>
          {[
            ["Mortgage P&I", result.mortgage],
            ["Property Tax", result.propertyTax],
            ["Insurance", result.insurance],
            ["Maintenance", result.maintenance],
          ].map(function(item) {
            return (
              <div key={item[0]} style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", marginBottom: "4px" }}>
                <span style={{ color: "#64748B" }}>{item[0]}</span>
                <span style={{ color: "#E2E8F0", fontFamily: "'JetBrains Mono', monospace", fontWeight: 600 }}>{fmt$(item[1])}</span>
              </div>
            );
          })}
          <div style={{ borderTop: "1px solid rgba(255,255,255,0.06)", marginTop: "6px", paddingTop: "6px", display: "flex", justifyContent: "space-between", fontSize: "13px" }}>
            <span style={{ color: TEAL, fontWeight: 600 }}>Total</span>
            <span style={{ color: TEAL, fontFamily: "'JetBrains Mono', monospace", fontWeight: 700 }}>{fmt$(result.totalBuyMonthly)}</span>
          </div>
        </div>
        <div style={cardStyle}>
          <div style={{ fontSize: "12px", color: GOLD, marginBottom: "8px", fontWeight: 600 }}>🔑 Monthly Rent Cost</div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", marginBottom: "4px" }}>
            <span style={{ color: "#64748B" }}>Starting Rent</span>
            <span style={{ color: "#E2E8F0", fontFamily: "'JetBrains Mono', monospace", fontWeight: 600 }}>{fmt$(monthlyRent)}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", marginBottom: "4px" }}>
            <span style={{ color: "#64748B" }}>Down Payment Invested</span>
            <span style={{ color: "#E2E8F0", fontFamily: "'JetBrains Mono', monospace", fontWeight: 600 }}>{fmt$(result.downPayment)}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
            <span style={{ color: "#64748B" }}>Monthly Savings Invested</span>
            <span style={{ color: "#E2E8F0", fontFamily: "'JetBrains Mono', monospace", fontWeight: 600 }}>
              {fmt$(Math.max(0, result.totalBuyMonthly - monthlyRent))}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── SIMULATOR 2: Side Income Compound Effect ─── */
function SideIncome() {
  const [extraMonthly, setExtraMonthly] = useState(500);
  const [investPct, setInvestPct] = useState(70);
  const [annualReturn, setAnnualReturn] = useState(8);
  const [years, setYears] = useState(20);
  const [taxRate, setTaxRate] = useState(25);

  const result = useMemo(function() {
    var monthlyInvest = extraMonthly * investPct / 100;
    var afterTaxMonthly = extraMonthly * (1 - taxRate / 100);
    var investData = compound(0, monthlyInvest * (1 - taxRate / 100), annualReturn, years);
    var savingsData = compound(0, afterTaxMonthly, 0.5, years);

    var chartData = investData.map(function(d, i) {
      return {
        year: d.year,
        invested: d.value,
        savings: savingsData[i] ? savingsData[i].value : 0,
        cash: Math.round(afterTaxMonthly * 12 * d.year),
      };
    });

    var totalEarned = extraMonthly * 12 * years;
    var totalAfterTax = afterTaxMonthly * 12 * years;
    var investedGrowth = investData[investData.length - 1].value;
    var freeReturn = investedGrowth - (monthlyInvest * (1 - taxRate / 100) * 12 * years);

    return { chartData: chartData, totalEarned: totalEarned, totalAfterTax: totalAfterTax, investedGrowth: investedGrowth, freeReturn: freeReturn, monthlyInvest: monthlyInvest, afterTaxMonthly: afterTaxMonthly };
  }, [extraMonthly, investPct, annualReturn, years, taxRate]);

  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(155px, 1fr))", gap: "10px", marginBottom: "20px" }}>
        <InputField label="Extra Monthly Income" value={extraMonthly} setValue={setExtraMonthly} step={100} />
        <InputField label="% Invested" value={investPct} setValue={setInvestPct} step={5} />
        <InputField label="Expected Return %" value={annualReturn} setValue={setAnnualReturn} step={0.5} />
        <InputField label="Tax Rate %" value={taxRate} setValue={setTaxRate} step={1} />
        <InputField label="Time Horizon (years)" value={years} setValue={setYears} step={1} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: "10px", marginBottom: "20px" }}>
        {[
          { label: "Total Earned", value: fmt$(result.totalEarned), color: "#E2E8F0", sub: years + " years" },
          { label: "After Tax", value: fmt$(result.totalAfterTax), color: SLATE, sub: "take-home" },
          { label: "If Invested", value: fmt$(result.investedGrowth), color: TEAL, sub: investPct + "% invested" },
          { label: "Free Money", value: fmt$(result.freeReturn), color: GOLD, sub: "compound interest" },
        ].map(function(s, i) {
          return (
            <div key={i} style={{ ...cardStyle, textAlign: "center", padding: "14px" }}>
              <div style={{ fontSize: "10px", color: "#475569", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: "4px" }}>{s.label}</div>
              <div style={{ fontSize: "20px", fontWeight: 700, color: s.color, fontFamily: "'JetBrains Mono', monospace" }}>{s.value}</div>
              <div style={{ fontSize: "10px", color: "#334155" }}>{s.sub}</div>
            </div>
          );
        })}
      </div>

      <div style={cardStyle}>
        <div style={{ fontSize: "13px", color: "#64748B", marginBottom: "12px" }}>
          ${extraMonthly}/mo side income: 3 strategies compared
        </div>
        <ResponsiveContainer width="100%" height={260}>
          <AreaChart data={result.chartData}>
            <defs>
              <linearGradient id="invGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={TEAL} stopOpacity={0.25} />
                <stop offset="100%" stopColor={TEAL} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
            <XAxis dataKey="year" tick={{ fill: "#475569", fontSize: 11 }} axisLine={{ stroke: "rgba(255,255,255,0.06)" }} />
            <YAxis tickFormatter={fmtK} tick={{ fill: "#475569", fontSize: 11 }} axisLine={{ stroke: "rgba(255,255,255,0.06)" }} width={55} />
            <Tooltip content={CustomTooltip} />
            <Area type="monotone" dataKey="invested" name="Invest in Market" stroke={TEAL} fill="url(#invGrad)" strokeWidth={2.5} dot={false} />
            <Line type="monotone" dataKey="savings" name="Savings Account" stroke={GOLD} strokeWidth={2} dot={false} strokeDasharray="6 3" />
            <Line type="monotone" dataKey="cash" name="Cash (No Growth)" stroke={CORAL} strokeWidth={1.5} dot={false} strokeDasharray="3 3" />
            <Legend wrapperStyle={{ fontSize: "12px" }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/* ─── SIMULATOR 3: Debt Payoff vs Invest ─── */
function DebtVsInvest() {
  const [debtBalance, setDebtBalance] = useState(30000);
  const [debtRate, setDebtRate] = useState(6.5);
  const [minPayment, setMinPayment] = useState(350);
  const [extraCash, setExtraCash] = useState(500);
  const [investReturn, setInvestReturn] = useState(8);
  const [years, setYears] = useState(15);

  const result = useMemo(function() {
    var data = [];
    var debtA = debtBalance;
    var investA = 0;
    var totalPayA = minPayment + extraCash;
    var drA = debtRate / 100 / 12;
    var irA = investReturn / 100 / 12;
    var debtPaidOffYearA = years;

    var debtB = debtBalance;
    var investB = 0;
    var drB = debtRate / 100 / 12;
    var irB = investReturn / 100 / 12;

    for (var y = 0; y <= years; y++) {
      var netA = investA - Math.max(0, debtA);
      var netB = investB - Math.max(0, debtB);
      data.push({ year: y, aggressive: Math.round(netA), balanced: Math.round(netB) });

      if (y === years) break;

      for (var m = 0; m < 12; m++) {
        if (debtA > 0) {
          var intA = debtA * drA;
          var princA = Math.min(debtA, totalPayA - intA);
          debtA = Math.max(0, debtA - princA);
          if (debtA <= 0) debtPaidOffYearA = Math.min(debtPaidOffYearA, y + (m + 1) / 12);
        } else {
          investA = investA * (1 + irA) + totalPayA;
        }

        if (debtB > 0) {
          var intB = debtB * drB;
          var princB = Math.min(debtB, minPayment - intB);
          debtB = Math.max(0, debtB - princB);
        }
        investB = investB * (1 + irB) + extraCash;
      }
    }

    var finalA = data[data.length - 1].aggressive;
    var finalB = data[data.length - 1].balanced;
    var winner = finalA > finalB ? "aggressive" : "balanced";

    return { data: data, finalA: finalA, finalB: finalB, winner: winner, diff: Math.abs(finalA - finalB), debtPaidOffYearA: Math.round(debtPaidOffYearA * 10) / 10 };
  }, [debtBalance, debtRate, minPayment, extraCash, investReturn, years]);

  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: "10px", marginBottom: "20px" }}>
        <InputField label="Debt Balance" value={debtBalance} setValue={setDebtBalance} step={1000} />
        <InputField label="Debt Interest Rate %" value={debtRate} setValue={setDebtRate} step={0.25} />
        <InputField label="Minimum Payment" value={minPayment} setValue={setMinPayment} step={50} />
        <InputField label="Extra Cash/Month" value={extraCash} setValue={setExtraCash} step={50} />
        <InputField label="Invest Return %" value={investReturn} setValue={setInvestReturn} step={0.5} />
        <InputField label="Time Horizon (yrs)" value={years} setValue={setYears} step={1} />
      </div>

      <div style={{
        ...cardStyle, textAlign: "center", marginBottom: "20px",
        background: result.winner === "aggressive"
          ? "linear-gradient(135deg, rgba(251,113,133,0.08), rgba(251,113,133,0.03))"
          : "linear-gradient(135deg, rgba(45,212,191,0.08), rgba(45,212,191,0.03))",
        borderColor: result.winner === "aggressive" ? "rgba(251,113,133,0.2)" : "rgba(45,212,191,0.2)",
      }}>
        <div style={{ fontSize: "13px", color: "#64748B", marginBottom: "4px", textTransform: "uppercase", letterSpacing: "0.08em" }}>Optimal Strategy</div>
        <div style={{ fontSize: "clamp(22px, 3.5vw, 32px)", fontWeight: 700, color: result.winner === "aggressive" ? CORAL : TEAL }}>
          {result.winner === "aggressive" ? "⚔️ Crush Debt First" : "⚖️ Balance Both"}
        </div>
        <div style={{ fontSize: "14px", color: "#94A3B8", marginTop: "4px" }}>
          Ahead by <span style={{ color: "#E2E8F0", fontWeight: 700, fontFamily: "'JetBrains Mono', monospace" }}>{fmt$(result.diff)}</span> after {years} years
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "16px" }}>
        <div style={{ ...cardStyle, borderColor: "rgba(251,113,133,0.15)" }}>
          <div style={{ fontSize: "12px", color: CORAL, fontWeight: 600, marginBottom: "6px" }}>⚔️ Aggressive Payoff</div>
          <div style={{ fontSize: "11px", color: "#64748B", lineHeight: 1.6 }}>
            Pay {fmt$(minPayment + extraCash)}/mo toward debt, then invest everything after debt-free (~{result.debtPaidOffYearA} yrs)
          </div>
          <div style={{ fontSize: "18px", fontWeight: 700, color: CORAL, fontFamily: "'JetBrains Mono', monospace", marginTop: "8px" }}>{fmt$(result.finalA)}</div>
          <div style={{ fontSize: "10px", color: "#475569" }}>net worth at year {years}</div>
        </div>
        <div style={{ ...cardStyle, borderColor: "rgba(45,212,191,0.15)" }}>
          <div style={{ fontSize: "12px", color: TEAL, fontWeight: 600, marginBottom: "6px" }}>⚖️ Balanced Approach</div>
          <div style={{ fontSize: "11px", color: "#64748B", lineHeight: 1.6 }}>
            Pay {fmt$(minPayment)}/mo minimum on debt + invest {fmt$(extraCash)}/mo simultaneously
          </div>
          <div style={{ fontSize: "18px", fontWeight: 700, color: TEAL, fontFamily: "'JetBrains Mono', monospace", marginTop: "8px" }}>{fmt$(result.finalB)}</div>
          <div style={{ fontSize: "10px", color: "#475569" }}>net worth at year {years}</div>
        </div>
      </div>

      <div style={cardStyle}>
        <div style={{ fontSize: "13px", color: "#64748B", marginBottom: "12px" }}>Net Worth Over Time (Assets minus Debt)</div>
        <ResponsiveContainer width="100%" height={260}>
          <AreaChart data={result.data}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
            <XAxis dataKey="year" tick={{ fill: "#475569", fontSize: 11 }} axisLine={{ stroke: "rgba(255,255,255,0.06)" }} />
            <YAxis tickFormatter={fmtK} tick={{ fill: "#475569", fontSize: 11 }} axisLine={{ stroke: "rgba(255,255,255,0.06)" }} width={55} />
            <Tooltip content={CustomTooltip} />
            <Line type="monotone" dataKey="aggressive" name="Crush Debt First" stroke={CORAL} strokeWidth={2.5} dot={false} />
            <Line type="monotone" dataKey="balanced" name="Balance Both" stroke={TEAL} strokeWidth={2.5} dot={false} />
            <Legend wrapperStyle={{ fontSize: "12px" }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/* ─── SIMULATOR 4: Savings Rate to FIRE ─── */
function SavingsRate() {
  const [income, setIncome] = useState(85000);
  const [savingsRate, setSavingsRate] = useState(25);
  const [currentSaved, setCurrentSaved] = useState(15000);
  const [annualReturn, setAnnualReturn] = useState(8);
  const [withdrawalRate, setWithdrawalRate] = useState(4);

  const result = useMemo(function() {
    var annualExpenses = income * (1 - savingsRate / 100);
    var fireNumber = annualExpenses / (withdrawalRate / 100);

    var rates = [savingsRate - 10, savingsRate - 5, savingsRate, savingsRate + 5, savingsRate + 10]
      .filter(function(r) { return r > 0 && r < 95; });

    var scenarios = rates.map(function(rate) {
      var exp = income * (1 - rate / 100);
      var target = exp / (withdrawalRate / 100);
      var mSave = income * rate / 100 / 12;
      var data = [];
      var bal = currentSaved;
      var mr = annualReturn / 100 / 12;
      var fireYear = null;

      for (var y = 0; y <= 40; y++) {
        if (bal >= target && fireYear === null) fireYear = y;
        data.push({ year: y, value: Math.round(bal) });
        for (var m = 0; m < 12; m++) {
          bal = bal * (1 + mr) + mSave;
        }
      }
      return { rate: rate, data: data, fireYear: fireYear, target: Math.round(target) };
    });

    var mainScenario = scenarios.find(function(s) { return s.rate === savingsRate; });
    var chartData = [];
    for (var y = 0; y <= 40; y++) {
      var point = { year: y, fireTarget: mainScenario ? mainScenario.target : 0 };
      scenarios.forEach(function(s) {
        point["rate_" + s.rate] = s.data[y] ? s.data[y].value : 0;
      });
      chartData.push(point);
    }

    return {
      scenarios: scenarios,
      chartData: chartData,
      fireNumber: Math.round(fireNumber),
      annualExpenses: Math.round(annualExpenses),
      mainFireYear: mainScenario ? mainScenario.fireYear : null,
      rates: rates,
    };
  }, [income, savingsRate, currentSaved, annualReturn, withdrawalRate]);

  var lineColors = ["#475569", "#64748B", TEAL, GOLD, CORAL];

  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: "10px", marginBottom: "20px" }}>
        <InputField label="Annual Income" value={income} setValue={setIncome} step={5000} />
        <InputField label="Savings Rate %" value={savingsRate} setValue={setSavingsRate} step={1} />
        <InputField label="Currently Saved" value={currentSaved} setValue={setCurrentSaved} step={5000} />
        <InputField label="Expected Return %" value={annualReturn} setValue={setAnnualReturn} step={0.5} />
        <InputField label="Withdrawal Rate %" value={withdrawalRate} setValue={setWithdrawalRate} step={0.25} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: "10px", marginBottom: "20px" }}>
        {[
          { label: "FIRE Number", value: fmt$(result.fireNumber), color: TEAL, sub: "target portfolio" },
          { label: "Years to FIRE", value: result.mainFireYear !== null ? String(result.mainFireYear) : "40+", color: GOLD, sub: "at " + savingsRate + "% savings" },
          { label: "Annual Expenses", value: fmt$(result.annualExpenses), color: CORAL, sub: "current lifestyle" },
          { label: "Monthly Savings", value: fmt$(income * savingsRate / 100 / 12), color: SLATE, sub: "invested/mo" },
        ].map(function(s, i) {
          return (
            <div key={i} style={{ ...cardStyle, textAlign: "center", padding: "14px" }}>
              <div style={{ fontSize: "10px", color: "#475569", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: "4px" }}>{s.label}</div>
              <div style={{ fontSize: "22px", fontWeight: 700, color: s.color, fontFamily: "'JetBrains Mono', monospace" }}>{s.value}</div>
              <div style={{ fontSize: "10px", color: "#334155" }}>{s.sub}</div>
            </div>
          );
        })}
      </div>

      <div style={{ ...cardStyle, marginBottom: "16px" }}>
        <div style={{ fontSize: "13px", color: "#64748B", marginBottom: "10px" }}>How savings rate changes your timeline</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(100px, 1fr))", gap: "6px" }}>
          {result.scenarios.map(function(s) {
            return (
              <div key={s.rate} style={{
                background: s.rate === savingsRate ? "rgba(45,212,191,0.1)" : "rgba(0,0,0,0.2)",
                borderRadius: "10px", padding: "12px", textAlign: "center",
                border: s.rate === savingsRate ? "1px solid rgba(45,212,191,0.25)" : "1px solid transparent",
              }}>
                <div style={{ fontSize: "16px", fontWeight: 700, color: s.rate === savingsRate ? TEAL : "#94A3B8", fontFamily: "'JetBrains Mono', monospace" }}>
                  {s.rate}%
                </div>
                <div style={{ fontSize: "11px", color: "#64748B", marginTop: "2px" }}>savings rate</div>
                <div style={{
                  fontSize: "20px", fontWeight: 700, marginTop: "6px",
                  color: s.fireYear !== null ? (s.rate === savingsRate ? GOLD : "#CBD5E1") : "#475569",
                  fontFamily: "'JetBrains Mono', monospace",
                }}>
                  {s.fireYear !== null ? s.fireYear + "y" : "40+"}
                </div>
                <div style={{ fontSize: "10px", color: "#475569" }}>to FIRE</div>
              </div>
            );
          })}
        </div>
      </div>

      <div style={cardStyle}>
        <div style={{ fontSize: "13px", color: "#64748B", marginBottom: "12px" }}>Portfolio Growth at Different Savings Rates</div>
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={result.chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
            <XAxis dataKey="year" tick={{ fill: "#475569", fontSize: 11 }} axisLine={{ stroke: "rgba(255,255,255,0.06)" }} />
            <YAxis tickFormatter={fmtK} tick={{ fill: "#475569", fontSize: 11 }} axisLine={{ stroke: "rgba(255,255,255,0.06)" }} width={55} />
            <Tooltip content={CustomTooltip} />
            {result.rates.map(function(rate, i) {
              return (
                <Line key={rate} type="monotone" dataKey={"rate_" + rate} name={rate + "%"}
                  stroke={lineColors[i] || SLATE} strokeWidth={rate === savingsRate ? 3 : 1.5}
                  dot={false} strokeDasharray={rate === savingsRate ? undefined : "4 2"}
                />
              );
            })}
            <Line type="monotone" dataKey="fireTarget" name="FIRE Target" stroke="#EF4444"
              strokeWidth={1} dot={false} strokeDasharray="8 4" />
            <Legend wrapperStyle={{ fontSize: "11px" }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/* ─── MAIN APP ─── */
var TABS = [
  { key: "rent", label: "Rent vs Buy", icon: "🏠", desc: "Should you buy a home or invest the difference?" },
  { key: "side", label: "Side Income", icon: "💰", desc: "How extra income compounds into serious wealth" },
  { key: "debt", label: "Debt vs Invest", icon: "⚖️", desc: "Pay off debt aggressively or invest simultaneously?" },
  { key: "fire", label: "FIRE Timeline", icon: "🔥", desc: "How savings rate determines financial freedom" },
];

export default function WealthPath() {
  const [activeTab, setActiveTab] = useState("rent");

  var currentTab = TABS.find(function(t) { return t.key === activeTab; });

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(170deg, " + BG + " 0%, #0B1121 40%, #0D1528 100%)",
      fontFamily: "'Outfit', 'DM Sans', system-ui, sans-serif",
      color: "#E2E8F0",
      padding: 0,
    }}>
      <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet" />

      <div style={{ position: "fixed", top: "-25%", right: "-20%", width: "700px", height: "700px", background: "radial-gradient(circle, rgba(212,160,23,0.05) 0%, transparent 65%)", pointerEvents: "none" }} />
      <div style={{ position: "fixed", bottom: "-25%", left: "-15%", width: "600px", height: "600px", background: "radial-gradient(circle, rgba(45,212,191,0.04) 0%, transparent 65%)", pointerEvents: "none" }} />

      <div style={{ position: "relative", zIndex: 1, maxWidth: "920px", margin: "0 auto", padding: "36px 20px" }}>
        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: "36px" }}>
          <div style={{
            display: "inline-flex", alignItems: "center", gap: "8px",
            background: "rgba(212,160,23,0.08)", border: "1px solid rgba(212,160,23,0.15)",
            borderRadius: "100px", padding: "6px 16px", marginBottom: "18px",
            fontSize: "11px", color: GOLD, letterSpacing: "0.08em", textTransform: "uppercase",
            fontFamily: "'JetBrains Mono', monospace", fontWeight: 500,
          }}>
            <span style={{ width: "5px", height: "5px", borderRadius: "50%", background: GOLD, boxShadow: "0 0 8px " + GOLD }} />
            Financial Decision Engine
          </div>
          <h1 style={{
            fontSize: "clamp(32px, 5vw, 52px)", fontWeight: 800, margin: "0 0 10px",
            background: "linear-gradient(135deg, #FFFFFF 0%, " + GOLD + " 60%, #B8860B 100%)",
            WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
            lineHeight: 1.05, letterSpacing: "-0.04em",
          }}>
            WealthPath
          </h1>
          <p style={{ fontSize: "16px", color: "#64748B", maxWidth: "500px", margin: "0 auto", lineHeight: 1.6, fontWeight: 300 }}>
            Model the financial decisions that actually matter. Real math, real projections, zero guesswork.
          </p>
        </div>

        {/* Tab Navigation */}
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(" + TABS.length + ", 1fr)",
          gap: "6px", marginBottom: "28px",
          background: "rgba(0,0,0,0.2)",
          borderRadius: "14px", padding: "5px",
          border: "1px solid rgba(255,255,255,0.04)",
        }}>
          {TABS.map(function(tab) {
            return (
              <button key={tab.key} onClick={function() { setActiveTab(tab.key); }} style={{
                padding: "12px 8px", borderRadius: "10px", border: "none", cursor: "pointer",
                background: activeTab === tab.key
                  ? "linear-gradient(135deg, rgba(212,160,23,0.12), rgba(212,160,23,0.06))"
                  : "transparent",
                transition: "all 0.25s ease",
                boxShadow: activeTab === tab.key ? "0 0 20px rgba(212,160,23,0.08)" : "none",
              }}>
                <div style={{ fontSize: "18px", marginBottom: "3px" }}>{tab.icon}</div>
                <div style={{
                  fontSize: "12px", fontWeight: 600,
                  color: activeTab === tab.key ? GOLD : "#475569",
                }}>{tab.label}</div>
              </button>
            );
          })}
        </div>

        {/* Active Tab Description */}
        <div style={{
          fontSize: "14px", color: "#64748B", textAlign: "center", marginBottom: "24px",
          fontStyle: "italic", fontWeight: 300,
        }}>
          {currentTab ? currentTab.desc : ""}
        </div>

        {/* Simulator Content */}
        <div key={activeTab} style={{ animation: "wpFadeIn 0.4s ease" }}>
          {activeTab === "rent" && <RentVsBuy />}
          {activeTab === "side" && <SideIncome />}
          {activeTab === "debt" && <DebtVsInvest />}
          {activeTab === "fire" && <SavingsRate />}
        </div>

        {/* CTA Section */}
        <div style={{
          marginTop: "36px", ...cardStyle, textAlign: "center",
          background: "linear-gradient(135deg, rgba(212,160,23,0.06), rgba(45,212,191,0.04))",
          borderColor: "rgba(212,160,23,0.12)",
        }}>
          <div style={{ fontSize: "16px", fontWeight: 600, color: "#E2E8F0", marginBottom: "6px" }}>
            Ready to act on these insights?
          </div>
          <p style={{ fontSize: "13px", color: "#64748B", margin: "0 0 14px", lineHeight: 1.6 }}>
            Open a high-yield savings account, start a brokerage, or explore mortgage options.
          </p>
          <div style={{ display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap" }}>
            {["Open Brokerage Account", "Compare Mortgage Rates", "High-Yield Savings"].map(function(label) {
              return (
                <button key={label} style={{
                  background: "rgba(212,160,23,0.12)", border: "1px solid rgba(212,160,23,0.25)",
                  borderRadius: "10px", padding: "10px 20px",
                  color: GOLD, fontSize: "13px", fontWeight: 600, cursor: "pointer",
                  transition: "all 0.2s",
                }}>
                  {label} →
                </button>
              );
            })}
          </div>
          <p style={{ fontSize: "10px", color: "#334155", margin: "10px 0 0" }}>
            Affiliate links — We may earn a commission at no cost to you
          </p>
        </div>

        {/* Disclaimer */}
        <div style={{
          marginTop: "20px", fontSize: "11px", color: "#334155", textAlign: "center", lineHeight: 1.7,
          padding: "0 20px",
        }}>
          <strong style={{ color: "#475569" }}>Disclaimer:</strong> WealthPath provides estimates for educational purposes only.
          Projections use simplified models and do not account for all real-world factors. This is not financial advice.
          Consult a licensed financial advisor for personalized guidance.
        </div>

        {/* Footer */}
        <div style={{ marginTop: "24px", textAlign: "center", fontSize: "12px", color: "#1E293B" }}>
          <p style={{ margin: 0 }}>WealthPath — Financial decisions, simplified</p>
          <p style={{ margin: "4px 0 0" }}>Free for 3 simulations/day — Pro: unlimited access for $4.99/mo</p>
        </div>
      </div>

      <style>{"\
        @keyframes wpFadeIn {\
          from { opacity: 0; transform: translateY(14px); }\
          to { opacity: 1; transform: translateY(0); }\
        }\
        input[type=number]::-webkit-inner-spin-button,\
        input[type=number]::-webkit-outer-spin-button {\
          -webkit-appearance: none; margin: 0;\
        }\
        input[type=number] { -moz-appearance: textfield; }\
        * { box-sizing: border-box; }\
        .recharts-legend-item-text { color: #94A3B8 !important; }\
      "}</style>
    </div>
  );
}
