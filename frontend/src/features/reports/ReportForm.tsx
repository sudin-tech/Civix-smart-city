import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { reportsApi } from "@/services/endpoints";
import { LocationPicker, type GeoPoint } from "@/components/LocationPicker";
import { PhotoUploader } from "@/components/Photos";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { categoryGuess } from "@/utils/categories";
import { useAuth } from "@/app/auth";
import { Check, ShieldAlert } from "lucide-react";

type PendingFiles = { kind: string; file: File }[];

const chipBase =
  "inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-semibold transition-all duration-150 active:scale-[0.97]";
const chipIdle = "border-slate-300 bg-white text-slate-700 hover:border-brand-600 hover:bg-brand-50/60";
const chipOn = "border-brand-700 bg-brand-700 text-white shadow-sm";

function Eyebrow({ children }: { children: string }) {
  return <p className="overline">{children}</p>;
}

function QuestionLabel({ text, required }: { text: string; required?: boolean }) {
  return (
    <p className="text-sm font-medium text-slate-800">
      {text}
      {required && (
        <span className="text-brand-600" aria-hidden="true">
          {" "}
          *
        </span>
      )}
    </p>
  );
}

function OptionChip({
  label,
  active,
  onPick,
}: {
  label: string;
  active: boolean;
  onPick: () => void;
}) {
  return (
    <button type="button" aria-pressed={active} onClick={onPick} className={`${chipBase} ${active ? chipOn : chipIdle}`}>
      {active && <Check className="check-pop h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      {label}
    </button>
  );
}

export function ReportForm() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const categories = useQuery({ queryKey: ["categories"], queryFn: reportsApi.categories });

  const [category, setCategory] = useState<string>("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [description, setDescription] = useState("");
  const [severity, setSeverity] = useState("MODERATE");
  const [point, setPoint] = useState<GeoPoint | null>(null);
  const [address, setAddress] = useState("");
  const [ward, setWard] = useState(user?.ward ?? "");
  const [autoWard, setAutoWard] = useState<string | null>(null);
  const wardEdited = useRef(false);
  const [pendingPhotos, setPendingPhotos] = useState<PendingFiles>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cat = categories.data?.find((c) => c.code === category);

  const [primaryQuestion, ...restQuestions] = cat?.questions ?? [];
  const yesNoQuestions = restQuestions.filter((q) => q.type === "yes_no");
  const scaleQuestions = restQuestions.filter((q) => q.type === "select" || q.type === "radio");
  const textQuestions = restQuestions.filter((q) => q.type === "text");
  const answeredCount = cat
    ? cat.questions.filter((q) => (answers[q.key] ?? "").trim() !== "").length
    : 0;

  function addPending(file: File, kind: string) {
    setPendingPhotos((prev) => [...prev, { kind, file }]);
  }

  useEffect(() => {
    if (!point) return;
    wardEdited.current = false;
    let cancelled = false;
    reportsApi
      .wardFor(point.latitude, point.longitude)
      .then((r) => {
        if (cancelled || wardEdited.current) return;
        setWard(r.ward);
        setAutoWard(r.ward);
      })
      .catch(() => {
        /* keep the current ward if derivation fails */
      });
    return () => {
      cancelled = true;
    };
  }, [point]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!cat) {
      setError("Please choose a problem category.");
      return;
    }
    for (const q of cat.questions) {
      if (q.required && !(answers[q.key] ?? "").trim()) {
        setError(`Please answer: ${q.label}`);
        return;
      }
    }
    if (!point) {
      setError("Please drop a pin for the location on the map.");
      return;
    }
    if (!description.trim()) {
      setError("Please describe the problem.");
      return;
    }

    setSubmitting(true);
    try {
      const detail = await reportsApi.create({
        category: cat.code,
        description: description.trim(),
        details: answers,
        latitude: point.latitude,
        longitude: point.longitude,
        address: address.trim() || null,
        ward: ward.trim() || undefined,
        severity,
      });

      for (const p of pendingPhotos) {
        await reportsApi.uploadPhoto(detail.id, p.file, p.kind);
      }

      navigate(`/citizen/reports/${detail.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit the report. Please try again.");
      setSubmitting(false);
    }
  }

  if (categories.isLoading) {
    return (
      <Card>
        <div className="py-12 text-center text-sm text-slate-500">Loading the reporting form…</div>
      </Card>
    );
  }
  if (categories.isError) {
    return (
      <Card>
        <p className="py-8 text-center text-sm text-red-600">Could not load categories. Is the backend running?</p>
      </Card>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <Card>
        <CardHeader
          title="What's the problem?"
          subtitle="Choose the closest match. We'll ask a few quick questions tailored to it."
        />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {categories.data?.map((c) => {
            const selected = c.code === category;
            return (
              <button
                type="button"
                key={c.code}
                onClick={() => {
                  setCategory(c.code);
                  setAnswers({});
                }}
                className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-all ${
                  selected
                    ? "border-brand-700 bg-brand-50/70"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                }`}
                aria-pressed={selected}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-bold ${
                    selected ? "bg-brand-700 text-white" : "bg-slate-100 text-brand-800"
                  }`}
                >
                  {c.environmental ? "♻" : "ℹ"}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-slate-900">{c.short_name}</span>
                  <span className="block truncate text-xs text-slate-500">{c.description}</span>
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      {cat && (
        <>
          <Card>
            <CardHeader
              title={categoryGuess(cat.code)}
              subtitle="Answer what applies. These details set the priority score, SLA and suggested team."
              action={
                <div className="flex flex-col items-end gap-1">
                  <span className="text-xs font-semibold tabular-nums text-slate-500">
                    {answeredCount}/{cat.questions.length} answered
                  </span>
                  <div className="h-1 w-24 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-brand-600 transition-all duration-300"
                      style={{
                        width: `${cat.questions.length ? (answeredCount / cat.questions.length) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </div>
              }
            />

            <div key={cat.code} className="stagger space-y-6">
              {primaryQuestion && (
                <div>
                  <Eyebrow>First, the essentials</Eyebrow>
                  <div className="mt-2.5">
                    <QuestionLabel text={primaryQuestion.label} required={primaryQuestion.required} />
                    {primaryQuestion.type === "text" ? (
                      <textarea
                        className="input mt-2"
                        rows={2}
                        value={answers[primaryQuestion.key] ?? ""}
                        onChange={(e) => setAnswers((a) => ({ ...a, [primaryQuestion.key]: e.target.value }))}
                        aria-label={primaryQuestion.label}
                      />
                    ) : (
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        {primaryQuestion.options.map((opt) => (
                          <OptionChip
                            key={opt}
                            label={opt}
                            active={answers[primaryQuestion.key] === opt}
                            onPick={() => setAnswers((a) => ({ ...a, [primaryQuestion.key]: opt }))}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {yesNoQuestions.length > 0 && (
                <div>
                  <Eyebrow>Quick impact checks</Eyebrow>
                  <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                    {yesNoQuestions.map((q) => {
                      const answered = (answers[q.key] ?? "").trim() !== "";
                      return (
                        <div
                          key={q.key}
                          className={`rounded-xl border p-3 transition-colors ${
                            answered ? "border-brand-200 bg-brand-50/40" : "border-slate-200 bg-white"
                          }`}
                        >
                          <QuestionLabel text={q.label} required={q.required} />
                          <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                            {q.options.map((opt) => (
                              <OptionChip
                                key={opt}
                                label={opt}
                                active={answers[q.key] === opt}
                                onPick={() => setAnswers((a) => ({ ...a, [q.key]: opt }))}
                              />
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {scaleQuestions.length > 0 && (
                <div>
                  <Eyebrow>Scale &amp; timing</Eyebrow>
                  <div className="mt-2.5 space-y-4">
                    {scaleQuestions.map((q) => (
                      <div key={q.key}>
                        <QuestionLabel text={q.label} required={q.required} />
                        <div className="mt-2 grid grid-cols-2 gap-2">
                          {q.options.map((opt) => (
                            <OptionChip
                              key={opt}
                              label={opt}
                              active={answers[q.key] === opt}
                              onPick={() => setAnswers((a) => ({ ...a, [q.key]: opt }))}
                            />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {textQuestions.length > 0 && (
                <div>
                  <Eyebrow>Anything else?</Eyebrow>
                  <div className="mt-2.5 space-y-4">
                    {textQuestions.map((q) => (
                      <div key={q.key}>
                        <QuestionLabel text={q.label} required={q.required} />
                        <textarea
                          className="input mt-2"
                          rows={2}
                          value={answers[q.key] ?? ""}
                          onChange={(e) => setAnswers((a) => ({ ...a, [q.key]: e.target.value }))}
                          aria-label={q.label}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Describe the problem"
              subtitle="Be specific. Notes like smells, timing, and access help field teams."
            />
            <div className="space-y-4">
              <div>
                <span className="label">Description</span>
                <textarea
                  className="input"
                  rows={4}
                  maxLength={2000}
                  value={description}
                  aria-label="Description"
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. A pile of construction debris has been dumped by the lake edge. Present for 3 days, smell worsening in the heat."
                />
                <p className="mt-1 text-right text-xs text-slate-400">{description.length}/2000</p>
              </div>
              <div>
                <span className="label">Perceived severity</span>
                <div className="flex flex-wrap gap-2">
                  {["LOW", "MODERATE", "HIGH", "CRITICAL"].map((s) => (
                    <button
                      type="button"
                      key={s}
                      aria-pressed={severity === s}
                      onClick={() => setSeverity(s)}
                      className={`rounded-lg border px-3 py-1.5 text-sm font-semibold ${
                        severity === s
                          ? "border-slate-900 bg-slate-900 text-white"
                          : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {s.charAt(0) + s.slice(1).toLowerCase()}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Where is it?"
              subtitle="Drop a pin on the map. Street-level accuracy helps the team get there fast."
            />
            <div className="space-y-4">
              <LocationPicker value={point} onChange={setPoint} />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <span className="label">Landmark / address (optional)</span>
                  <input
                    className="input"
                    value={address}
                    aria-label="Landmark or address"
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="e.g. Beside Ward 4 market entrance"
                  />
                </div>
                <div>
                  <span className="label">Ward</span>
                  <input
                    className="input"
                    value={ward}
                    aria-label="Ward"
                    onChange={(e) => {
                      wardEdited.current = true;
                      setAutoWard(null);
                      setWard(e.target.value);
                    }}
                    placeholder="Ward 1"
                  />
                  {autoWard && (
                    <p className="mt-1 text-xs text-brand-700">
                      Auto-filled from the {point ? "pinned location" : "map"}. Adjust if needed.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Photo evidence"
              subtitle="Photos raise the priority score and speed up triage. You can add more later."
            />
            <PhotoUploader
              uploading={uploading}
              onUpload={async (file, kind) => {
                setUploading(true);
                addPending(file, kind);
                setUploading(false);
              }}
            />
            {pendingPhotos.length > 0 && (
              <p className="mt-3 text-xs font-semibold text-brand-700">
                {pendingPhotos.length} photo{pendingPhotos.length === 1 ? "" : "s"} attached. Uploads after report
                creation.
              </p>
            )}
          </Card>
        </>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </div>
      )}

      {cat && (
        <div className="flex justify-end">
          <Button type="submit" size="lg" loading={submitting}>
            Submit report
          </Button>
        </div>
      )}
    </form>
  );
}