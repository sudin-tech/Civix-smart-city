import { Card } from "@/components/ui/Card";
import { ReportForm } from "@/features/reports/ReportForm";

export function ReportCreatePage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="page-title">Report a problem</h1>
        <p className="text-sm text-slate-600">
          Takes about a minute. A photo and a map pin help the city act faster.
        </p>
      </div>
      <Card className="border-brand-200">
        <p className="text-sm text-slate-600">
          Your report is scored right away — priority, SLA and the right team are suggested automatically.
          You'll be able to verify the fix when work is done.
        </p>
      </Card>
      <ReportForm />
    </div>
  );
}