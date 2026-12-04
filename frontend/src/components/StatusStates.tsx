import React from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Inbox, Loader2, ShieldAlert } from "lucide-react";

export function LoadingState({ label = "Loading data..." }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <Loader2 className="h-7 w-7 animate-spin text-[#C9F45A] mb-3" />
      <p className="text-sm text-[#C1CBB9]">{label}</p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-[rgba(201,244,90,0.22)] bg-[#102719]/60 p-10 text-center">
      <Inbox className="mx-auto h-9 w-9 text-[#A6B49D] mb-3" />
      <h3 className="text-base font-semibold text-[#F2F0D9]">{title}</h3>
      <p className="mt-1 text-sm text-[#C1CBB9] max-w-md mx-auto">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function PermissionDeniedState({
  requiredRoles,
  currentRole,
  homePath = "/",
}: {
  requiredRoles?: string[];
  currentRole?: string;
  homePath?: string;
}) {
  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-red-500/30 bg-[#102719] p-8 text-center">
      <ShieldAlert className="mx-auto h-10 w-10 text-red-400 mb-3" />
      <h2 className="text-lg font-semibold text-[#F2F0D9]">403 — Access Denied</h2>
      <p className="mt-2 text-sm text-[#C1CBB9]">
        Your current role ({currentRole ?? "Guest"}) is not authorized for this workspace.
        {requiredRoles && requiredRoles.length > 0 && ` Required: ${requiredRoles.join(", ")}.`}
      </p>
      <Link
        to={homePath}
        className="mt-5 inline-flex items-center rounded-full bg-[#C9F45A] px-5 py-2 text-sm font-semibold text-[#09180F] hover:bg-[#B6DC51]"
      >
        Return to Authorized Portal
      </Link>
    </div>
  );
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#09180F] p-6 text-[#F2F0D9]">
          <div className="max-w-md rounded-2xl border border-[rgba(201,244,90,0.2)] bg-[#102719] p-6 text-center">
            <AlertTriangle className="mx-auto h-9 w-9 text-amber-400 mb-3" />
            <h2 className="text-lg font-semibold">Something went wrong</h2>
            <p className="mt-1 text-sm text-[#C1CBB9]">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-4 rounded-full bg-[#C9F45A] px-5 py-2 text-sm font-semibold text-[#09180F]"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
