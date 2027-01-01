"use client";

import { useState } from "react";
import { CoverImageInput } from "@/components/admin/cover-image-input";

type CityCoverImageInputProps = {
  defaultValue?: string | null;
  slug: string;
};

export function CityCoverImageInput({
  defaultValue,
  slug,
}: CityCoverImageInputProps) {
  const [value, setValue] = useState(defaultValue ?? "");

  return (
    <div className="space-y-1">
      <input type="hidden" name="cover_image" value={value} />
      <CoverImageInput
        value={value}
        onChange={setValue}
        folder="cities"
        slugHint={slug}
        name="cover_image_input"
        label="Şehir Kapak Görseli"
      />
    </div>
  );
}
