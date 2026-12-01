"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, Clock } from "lucide-react";
import { PICKER_ID, choiceAfter, defaultChoice, type PickerLanguage, type SentencePart } from "@/lib/picker";

/**
 * "I want to learn [language ▾] in [language ▾]": the front page's way to a course, in the reader's
 * language, with the menus where that language's grammar puts them. The second menu lists what the
 * first language is taught in; when the pair has a course the picker links it, and when it is only
 * planned it says so, with no link. The choices are worked out when the site is built
 * (src/lib/picker.ts); this only chooses among them.
 */
export function LearnPicker({
  languages,
  initial,
  home,
  sentence,
  labels,
}: {
  languages: PickerLanguage[];
  /** The first menu's starting language. */
  initial: string;
  /** The page's own language, which the second menu starts on where it can. */
  home: string;
  sentence: SentencePart[];
  labels: { learn: string; via: string; open: string; coming: string };
}) {
  const id = useId();
  const [learn, setLearn] = useState(initial);
  const language = languages.find((l) => l.value === learn) ?? languages[0]!;
  const [value, setValue] = useState(() => defaultChoice(language, home).value);
  // Once the reader picks a teaching language, it stays when they change the language to learn, where it can.
  const [picked, setPicked] = useState(false);
  const choice = language.choices.find((c) => c.value === value) ?? defaultChoice(language, home);

  const chooseLanguage = (next: string) => {
    const l = languages.find((x) => x.value === next);
    if (!l) return;
    setLearn(next);
    setValue(choiceAfter(l, choice, picked, home).value);
  };

  const menu = (which: "learn" | "via") => {
    const learning = which === "learn";
    const options = learning ? languages : language.choices;
    return (
      <span key={which} className="relative mx-1 my-1 inline-block max-w-full align-middle">
        <label htmlFor={`${id}-${which}`} className="sr-only">
          {learning ? labels.learn : labels.via}
        </label>
        <select
          id={`${id}-${which}`}
          value={learning ? language.value : choice.value}
          onChange={(e) => {
            if (learning) chooseLanguage(e.target.value);
            else {
              setValue(e.target.value);
              setPicked(true);
            }
          }}
          className="max-w-full cursor-pointer appearance-none truncate rounded-xl border-[1.5px] border-line-2 bg-card py-1.5 ps-3 pe-9 font-semibold text-ink hover:border-sky focus-visible:border-sky"
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown size={18} className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-ink-2" aria-hidden="true" />
      </span>
    );
  };

  const course = choice.course;
  return (
    <div id={PICKER_ID}>
      <p className="text-xl leading-loose text-ink sm:text-2xl">
        {sentence.map((part, i) => ("menu" in part ? menu(part.menu) : <span key={i}>{part.text}</span>))}
      </p>
      <div aria-live="polite" className="mt-4 min-h-[3rem]">
        {course ? (
          <p className="leading-relaxed text-ink-2">
            <span lang={course.lang} dir={course.dir} className="font-semibold text-ink">
              {course.title}
            </span>{" "}
            · {course.detail}
          </p>
        ) : (
          <p className="flex items-start gap-2 font-semibold leading-relaxed text-ink">
            <Clock size={20} className="mt-0.5 shrink-0 text-gold-ink" aria-hidden="true" />
            <span>{labels.coming}</span>
          </p>
        )}
      </div>
      {course && (
        <p className="mt-4">
          <Link href={course.href} className="btn btn-primary">
            {course.start ? (
              <span lang={course.lang} dir={course.dir}>
                {course.start}
              </span>
            ) : (
              labels.open
            )}
            <ArrowRight size={16} className="rtl:rotate-180" aria-hidden="true" />
          </Link>
        </p>
      )}
    </div>
  );
}
