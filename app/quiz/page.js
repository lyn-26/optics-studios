"use client";

import { useState } from "react";
import Link from "next/link";
import { categories, packages, photos, styles } from "@/lib/seed";
import { Photo } from "../components/ui";
import { useStore } from "@/lib/store";

// Each answer adds points to one or more styles.
const QUESTIONS = [
  {
    id: "occasion",
    q: "What's the occasion?",
    options: [
      { label: "Wedding", value: "wedding", hint: "The big day", pts: { documentary: 1, "light-airy": 1 } },
      { label: "Engagement or couple", value: "engagement", hint: "Save-the-dates & just because", pts: { "light-airy": 1, moody: 1 } },
      { label: "Family", value: "family", hint: "Kids, parents, grandparents", pts: { documentary: 1, "light-airy": 1 } },
      { label: "Graduation", value: "graduation", hint: "Cap, gown and campus", pts: { editorial: 1, "light-airy": 1 } },
      { label: "Portrait", value: "portrait", hint: "Just you", pts: { moody: 1, editorial: 1 } },
      { label: "Business", value: "headshot", hint: "Headshots, products, marketing", pts: { editorial: 2 } },
    ],
  },
  {
    id: "mood",
    q: "Which mood do you want your photos to have?",
    options: [
      { label: "Bright & dreamy", value: "bright", hint: "Soft, happy, romantic", pts: { "light-airy": 3 } },
      { label: "Dramatic & cinematic", value: "dramatic", hint: "Shadows, rich color", pts: { moody: 3 } },
      { label: "Polished & bold", value: "polished", hint: "Confident, magazine-like", pts: { editorial: 3 } },
      { label: "Natural & candid", value: "candid", hint: "Real moments, no stiff poses", pts: { documentary: 3 } },
    ],
  },
  {
    id: "setting",
    q: "Where would you like to shoot?",
    options: [
      { label: "Outdoors", value: "outdoor", hint: "Parks, fields, campus", pts: { "light-airy": 1, documentary: 1 } },
      { label: "In the studio", value: "studio", hint: "Backdrops & controlled light", pts: { editorial: 2 } },
      { label: "At home or our venue", value: "home", hint: "Somewhere meaningful", pts: { documentary: 2 } },
      { label: "Evening / city", value: "city", hint: "Night lights & golden hour", pts: { moody: 2 } },
    ],
  },
  {
    id: "budget",
    q: "What budget are you thinking about?",
    options: [
      { label: "Under $250", value: 250, hint: "Quick and focused" },
      { label: "$250 – $500", value: 500, hint: "The classic session" },
      { label: "$500 – $1,000", value: 1000, hint: "More time, more images" },
      { label: "$1,000+", value: 99999, hint: "Full coverage" },
    ],
  },
];

function recommend(answers, packages) {
  const score = Object.fromEntries(styles.map((s) => [s.id, 0]));
  QUESTIONS.forEach((q) => {
    const opt = q.options.find((o) => o.value === answers[q.id]);
    Object.entries(opt?.pts || {}).forEach(([k, v]) => (score[k] += v));
  });
  const styleId = Object.entries(score).sort((a, b) => b[1] - a[1])[0][0];
  const style = styles.find((s) => s.id === styleId);

  const category = answers.occasion;
  const budget = answers.budget;
  const fits = packages.filter((p) => p.categories.includes(category));
  const affordable = fits.filter((p) => p.price <= budget).sort((a, b) => b.price - a.price);
  const pkg = affordable[0] || fits.sort((a, b) => a.price - b.price)[0] || packages[1];
  const overBudget = pkg.price > budget;

  let samples = photos.filter((p) => p.style === styleId && p.category === category);
  samples = [...samples, ...photos.filter((p) => p.style === styleId && p.category !== category)].slice(0, 4);

  return { style, pkg, samples, category, overBudget };
}

export default function QuizPage() {
  const { db } = useStore();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const done = step >= QUESTIONS.length;

  const choose = (qid, value) => {
    setAnswers({ ...answers, [qid]: value });
    setTimeout(() => setStep((s) => s + 1), 180);
  };

  if (done) {
    const { style, pkg, samples, category, overBudget } = recommend(answers, db?.packages?.length ? db.packages : packages);
    const catName = categories.find((c) => c.id === category)?.name;
    return (
      <div className="container">
        <p className="eyebrow">Your result</p>
        <div className="result-hero">
          <div className="style-media"><Photo src={style.photo} alt={style.name} /></div>
          <div>
            <h1>You're {style.name}</h1>
            <p>{style.description}</p>
            <dl className="spec">
              <dt>Lens</dt><dd>{style.lens}</dd>
              <dt>Lighting</dt><dd>{style.lighting}</dd>
            </dl>
            <div className="card" style={{ marginTop: 16 }}>
              <p className="eyebrow">Recommended package for {catName}</p>
              <div className="spread">
                <h3 style={{ margin: 0 }}>{pkg.name}</h3>
                <strong style={{ fontSize: "1.3rem" }}>${pkg.price}</strong>
              </div>
              <p className="muted small" style={{ margin: "6px 0 0" }}>{pkg.description}</p>
              {overBudget && (
                <p className="small" style={{ color: "var(--warn)", margin: "8px 0 0" }}>
                  This is our smallest package for this occasion, so it's a little above the budget you picked.
                </p>
              )}
            </div>
            <div className="row" style={{ marginTop: 16 }}>
              <Link href={`/book?package=${pkg.id}&category=${category}&style=${style.id}`} className="btn btn-accent">
                Build this package
              </Link>
              <button className="btn btn-ghost" onClick={() => { setAnswers({}); setStep(0); }}>Retake quiz</button>
            </div>
          </div>
        </div>

        <h2 style={{ marginTop: 48 }}>Sample {style.name} photos</h2>
        <div className="grid grid-4">
          {samples.map((p) => (
            <Link key={p.id} href={`/gallery?style=${style.id}`} style={{ aspectRatio: "4/5", borderRadius: 12, overflow: "hidden" }}>
              <Photo src={p.url} alt={p.title} />
            </Link>
          ))}
        </div>
      </div>
    );
  }

  const q = QUESTIONS[step];
  return (
    <div className="container narrow">
      <p className="eyebrow">Find your style · Question {step + 1} of {QUESTIONS.length}</p>
      <div className="progress"><span style={{ width: `${(step / QUESTIONS.length) * 100}%` }} /></div>
      <h1 style={{ fontSize: "2rem" }}>{q.q}</h1>
      <div className="options" style={{ marginTop: 20 }}>
        {q.options.map((o) => (
          <button key={String(o.value)} className={`option ${answers[q.id] === o.value ? "on" : ""}`} onClick={() => choose(q.id, o.value)}>
            <strong>{o.label}</strong>
            <span>{o.hint}</span>
          </button>
        ))}
      </div>
      {step > 0 && (
        <button className="btn btn-ghost btn-sm" style={{ marginTop: 20 }} onClick={() => setStep(step - 1)}>
          ← Back
        </button>
      )}
    </div>
  );
}
