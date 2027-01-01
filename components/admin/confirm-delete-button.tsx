"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";

type ConfirmDeleteButtonProps = {
  action: () => void | Promise<void>;
  confirmMessage: string;
  label?: string;
};

export function ConfirmDeleteButton({
  action,
  confirmMessage,
  label = "Sil",
}: ConfirmDeleteButtonProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [submitting, setSubmitting] = useState(false);

  return (
    <form
      ref={formRef}
      action={action}
      onSubmit={(e) => {
        if (!window.confirm(confirmMessage)) {
          e.preventDefault();
          return;
        }
        setSubmitting(true);
      }}
    >
      <Button
        type="submit"
        variant="destructive"
        size="sm"
        disabled={submitting}
      >
        <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
        {submitting ? "Siliniyor..." : label}
      </Button>
    </form>
  );
}
