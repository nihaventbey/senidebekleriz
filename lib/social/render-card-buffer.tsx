import { ImageResponse } from "next/og";
import {
  BRAND_THEMES,
  FORMAT_DIMENSIONS,
  type SocialFormat,
  type SocialThemeVariant,
} from "@/lib/social/brand-kit";
import {
  loadBrandLogoDataUri,
  loadSocialFonts,
  prepareCoverDataUri,
  type BrandLogoAsset,
} from "@/lib/social/card-assets";
import {
  MEDIA_BUCKET,
  getMediaPublicUrl,
  getSupabaseAdminClient,
  safePathSegment,
} from "@/lib/storage/upload-image-from-url";

export type RenderCardInput = {
  format: SocialFormat;
  theme: SocialThemeVariant;
  headline: string;
  subtitle?: string;
  badge?: string;
  footerMeta?: string;
  coverUrl?: string | null;
  slideIndex?: number;
  slideTotal?: number;
  save?: boolean;
};

function buildCardElement(
  input: RenderCardInput,
  width: number,
  height: number,
  coverDataUri: string | null,
  hasCustomFonts: boolean,
  logo: BrandLogoAsset | null,
  emblem: BrandLogoAsset | null
) {
  const isVertical = height > width;
  const isWide = width > height;
  const isStoryOrReel = height >= 1800;

  // When there is no verified cover image, render dark seal editorial card per brand standard.
  const effectiveTheme = !coverDataUri && input.theme === "light" ? "dark_seal" : input.theme;
  const palette = BRAND_THEMES[effectiveTheme];

  const padX = isWide ? 64 : 68;
  const padY = isStoryOrReel ? 120 : isWide ? 52 : 68;

  const titleLen = input.headline.length;
  const headlineSize = isWide
    ? titleLen > 65
      ? 42
      : 54
    : isStoryOrReel
      ? titleLen > 65
        ? 58
        : 72
      : titleLen > 65
        ? 50
        : 64;

  const subtitleSize = isWide ? 24 : isStoryOrReel ? 30 : 27;
  const badgeSize = isWide ? 18 : 22;

  const serifFamily = hasCustomFonts ? '"Newsreader", Georgia, serif' : "Georgia, serif";
  const sansFamily = hasCustomFonts
    ? '"Plus Jakarta Sans", system-ui, sans-serif'
    : "system-ui, sans-serif";

  const overlayBg = coverDataUri
    ? effectiveTheme === "light"
      ? "linear-gradient(180deg, rgba(10,10,10,0.48) 0%, rgba(10,10,10,0.18) 38%, rgba(10,10,10,0.90) 100%)"
      : effectiveTheme === "sepia"
        ? "linear-gradient(180deg, rgba(43,33,24,0.54) 0%, rgba(43,33,24,0.22) 38%, rgba(43,33,24,0.92) 100%)"
        : "linear-gradient(180deg, rgba(6,6,6,0.56) 0%, rgba(15,23,42,0.25) 38%, rgba(6,6,6,0.94) 100%)"
    : effectiveTheme === "sepia"
      ? `linear-gradient(145deg, ${palette.bg} 0%, ${palette.card} 100%)`
      : effectiveTheme === "light"
        ? `linear-gradient(145deg, ${palette.bg} 0%, ${palette.card} 100%)`
        : "linear-gradient(145deg, #0F172A 0%, #060606 58%, #1E293B 100%)";

  const onPhotoText = Boolean(coverDataUri);
  const titleColor = onPhotoText ? "#FFFFFF" : palette.text;
  const subtitleColor = onPhotoText ? "rgba(255,255,255,0.86)" : palette.muted;
  const brandColor = onPhotoText ? "#FBBF24" : palette.gold;
  const dividerColor = onPhotoText ? "rgba(251,191,36,0.72)" : palette.primary;

  const hasSlideCounter =
    typeof input.slideIndex === "number" &&
    typeof input.slideTotal === "number" &&
    input.slideTotal > 1;

  const topLogoHeight = isWide ? 36 : 42;
  const topLogoWidth = logo ? Math.round((logo.width / logo.height) * topLogoHeight) : 0;
  const footerLogoHeight = isWide ? 38 : 44;
  const footerLogoWidth = logo ? Math.round((logo.width / logo.height) * footerLogoHeight) : 0;

  return (
    <div
      style={{
        width: `${width}px`,
        height: `${height}px`,
        display: "flex",
        position: "relative",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundColor: palette.bgAlt,
        fontFamily: sansFamily,
        overflow: "hidden",
      }}
    >
      {/* Background Cover Photo (converted via sharp to JPEG data URI) */}
      {coverDataUri ? (
        <img
          src={coverDataUri}
          alt=""
          width={width}
          height={height}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: `${width}px`,
            height: `${height}px`,
            objectFit: "cover",
          }}
        />
      ) : null}

      {/* Gradient Scrim / Editorial Background */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: `${width}px`,
          height: `${height}px`,
          background: overlayBg,
          display: "flex",
        }}
      />

      {/* Subtle Seal Decorative Ring when no cover photo */}
      {!coverDataUri ? (
        <div
          style={{
            position: "absolute",
            top: isVertical ? -140 : -120,
            right: -120,
            width: isVertical ? 520 : 380,
            height: isVertical ? 520 : 380,
            borderRadius: "9999px",
            border: `2px solid ${palette.gold}44`,
            display: "flex",
          }}
        />
      ) : null}

      {/* Outer Editorial Border Frame for Typographic Cards */}
      {!coverDataUri ? (
        <div
          style={{
            position: "absolute",
            top: 28,
            left: 28,
            right: 28,
            bottom: 28,
            border: `2px solid ${palette.gold}55`,
            borderRadius: "24px",
            display: "flex",
          }}
        />
      ) : null}

      {/* Content Layer */}
      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: "100%",
          height: "100%",
          padding: `${padY}px ${padX}px`,
        }}
      >
        {/* Top Row: Category/City Badge + Slide Counter or Real Brand Logo */}
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              backgroundColor: palette.badgeBg,
              color: palette.badgeText,
              padding: "10px 22px",
              borderRadius: "9999px",
              fontSize: `${badgeSize}px`,
              fontWeight: 700,
              letterSpacing: "0.08em",
            }}
          >
            {(input.badge || "KÜLTÜR & SANAT").toUpperCase()}
          </div>

          {hasSlideCounter ? (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                backgroundColor: "rgba(0,0,0,0.52)",
                color: "#FFFFFF",
                border: "1px solid rgba(255,255,255,0.28)",
                padding: "8px 18px",
                borderRadius: "9999px",
                fontSize: `${badgeSize}px`,
                fontWeight: 700,
              }}
            >
              {`${input.slideIndex}/${input.slideTotal}`}
            </div>
          ) : logo ? (
            <img
              src={logo.dataUri}
              alt="Seni de Bekleriz"
              width={topLogoWidth}
              height={topLogoHeight}
              style={{
                width: `${topLogoWidth}px`,
                height: `${topLogoHeight}px`,
                objectFit: "contain",
              }}
            />
          ) : (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                color: brandColor,
                fontSize: `${badgeSize}px`,
                fontWeight: 700,
                letterSpacing: "0.14em",
              }}
            >
              SENİ DE BEKLERİZ
            </div>
          )}
        </div>

        {/* Center Seal Emblem when Typographic Card (no photo) */}
        {!coverDataUri ? (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-start",
              marginTop: isWide ? "0px" : "24px",
              marginBottom: "auto",
              paddingTop: isWide ? "18px" : "52px",
            }}
          >
            {emblem ? (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: isWide ? "10px 14px" : "14px 18px",
                  borderRadius: "20px",
                  border: `2px solid ${palette.gold}66`,
                  backgroundColor:
                    effectiveTheme === "dark_seal"
                      ? "rgba(255,255,255,0.92)"
                      : "rgba(255,255,255,0.55)",
                }}
              >
                <img
                  src={emblem.dataUri}
                  alt=""
                  width={emblem.width}
                  height={emblem.height}
                  style={{
                    width: `${emblem.width}px`,
                    height: `${emblem.height}px`,
                    objectFit: "contain",
                  }}
                />
              </div>
            ) : (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: isWide ? "64px" : "80px",
                  height: isWide ? "64px" : "80px",
                  borderRadius: "20px",
                  border: `2px solid ${palette.gold}`,
                  backgroundColor: `${palette.gold}22`,
                  color: palette.gold,
                  fontSize: isWide ? "28px" : "34px",
                  fontFamily: serifFamily,
                  fontWeight: 600,
                }}
              >
                S
              </div>
            )}
          </div>
        ) : null}

        {/* Bottom Text Stack */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: "100%",
            marginTop: "auto",
          }}
        >
          {/* Accent Bar */}
          <div
            style={{
              display: "flex",
              width: "84px",
              height: "6px",
              backgroundColor: dividerColor,
              borderRadius: "9999px",
              marginBottom: "24px",
            }}
          />

          {/* Headline */}
          <div
            style={{
              display: "flex",
              fontFamily: effectiveTheme === "sepia" ? serifFamily : sansFamily,
              fontSize: `${headlineSize}px`,
              fontWeight: effectiveTheme === "sepia" ? 600 : 700,
              lineHeight: 1.12,
              letterSpacing: "-0.02em",
              color: titleColor,
              marginBottom: input.subtitle ? "22px" : "30px",
            }}
          >
            {input.headline}
          </div>

          {/* Subtitle / Body */}
          {input.subtitle ? (
            <div
              style={{
                display: "flex",
                fontSize: `${subtitleSize}px`,
                fontWeight: 700,
                lineHeight: 1.38,
                color: subtitleColor,
                marginBottom: "30px",
                maxWidth: isWide ? "88%" : "100%",
              }}
            >
              {input.subtitle}
            </div>
          ) : null}

          {/* Footer Divider + Real Brand Logo Signature */}
          <div
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              width: "100%",
              borderTop: `1px solid ${onPhotoText ? "rgba(255,255,255,0.28)" : palette.border}`,
              paddingTop: "20px",
            }}
          >
            {logo ? (
              <img
                src={logo.dataUri}
                alt="Seni de Bekleriz"
                width={footerLogoWidth}
                height={footerLogoHeight}
                style={{
                  width: `${footerLogoWidth}px`,
                  height: `${footerLogoHeight}px`,
                  objectFit: "contain",
                }}
              />
            ) : (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  fontSize: `${isWide ? 18 : 22}px`,
                  fontWeight: 700,
                  letterSpacing: "0.06em",
                  color: brandColor,
                }}
              >
                SENİ DE BEKLERİZ
              </div>
            )}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                fontSize: `${isWide ? 18 : 20}px`,
                fontWeight: 700,
                color: subtitleColor,
              }}
            >
              {input.footerMeta || "senidebekleriz.com"}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export async function renderSocialCardImageResponse(
  input: RenderCardInput
): Promise<ImageResponse> {
  const dims = FORMAT_DIMENSIONS[input.format];
  const [fonts, coverDataUri] = await Promise.all([
    loadSocialFonts(),
    prepareCoverDataUri(input.coverUrl, dims.width, dims.height),
  ]);

  const effectiveTheme = !coverDataUri && input.theme === "light" ? "dark_seal" : input.theme;
  const logoVariant = coverDataUri || effectiveTheme === "dark_seal" ? "dark" : "light";
  const emblemHeight = dims.width > dims.height ? 58 : 74;

  const [logo, emblem] = await Promise.all([
    loadBrandLogoDataUri(logoVariant, 52),
    coverDataUri ? Promise.resolve(null) : loadBrandLogoDataUri("icon", emblemHeight),
  ]);

  const element = buildCardElement(
    input,
    dims.width,
    dims.height,
    coverDataUri,
    fonts.length > 0,
    logo,
    emblem
  );

  return new ImageResponse(element, {
    width: dims.width,
    height: dims.height,
    fonts: fonts.length > 0 ? fonts : undefined,
  });
}

export async function renderAndSaveSocialCard(input: RenderCardInput): Promise<{
  url: string;
  storagePath: string;
  width: number;
  height: number;
  format: SocialFormat;
  theme: SocialThemeVariant;
}> {
  const dims = FORMAT_DIMENSIONS[input.format];
  const imageResponse = await renderSocialCardImageResponse(input);
  const pngBuffer = Buffer.from(await imageResponse.arrayBuffer());
  const safeSlug = safePathSegment(input.headline) || "kart";
  const suffix = input.slideIndex ? `-s${input.slideIndex}` : "";
  const storagePath = `social/cards/${safeSlug}-${input.format}${suffix}-${Date.now().toString(36)}.png`;

  const supabaseAdmin = await getSupabaseAdminClient();
  const { error: uploadError } = await supabaseAdmin.storage
    .from(MEDIA_BUCKET)
    .upload(storagePath, pngBuffer, {
      contentType: "image/png",
      upsert: true,
    });

  if (uploadError) {
    throw new Error(`Görsel Supabase Storage'a kaydedilemedi: ${uploadError.message}`);
  }

  return {
    url: getMediaPublicUrl(storagePath),
    storagePath,
    width: dims.width,
    height: dims.height,
    format: input.format,
    theme: input.theme,
  };
}
