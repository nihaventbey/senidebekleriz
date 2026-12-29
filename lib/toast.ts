import { toast as sonner, type ExternalToast } from "sonner";

function normalizeToastOptions(
  descriptionOrOptions?: string | ExternalToast
): ExternalToast | undefined {
  if (typeof descriptionOrOptions === "string") {
    return descriptionOrOptions ? { description: descriptionOrOptions } : undefined;
  }
  return descriptionOrOptions;
}

export const toast = {
  success(message: string, descriptionOrOptions?: string | ExternalToast) {
    return sonner.success(message, normalizeToastOptions(descriptionOrOptions));
  },
  error(message: string, descriptionOrOptions?: string | ExternalToast) {
    return sonner.error(message, normalizeToastOptions(descriptionOrOptions));
  },
  info(message: string, descriptionOrOptions?: string | ExternalToast) {
    return sonner.info(message, normalizeToastOptions(descriptionOrOptions));
  },
  warning(message: string, descriptionOrOptions?: string | ExternalToast) {
    return sonner.warning(message, normalizeToastOptions(descriptionOrOptions));
  },
  loading(message: string, options?: ExternalToast) {
    return sonner.loading(message, options);
  },
  dismiss(id?: string | number) {
    sonner.dismiss(id);
  },
  promise<T>(
    promise: Promise<T>,
    messages: {
      loading: string;
      success: string;
      error: string;
    }
  ) {
    return sonner.promise(promise, messages);
  },
};
