import { lightThemeColors, darkThemeColors } from "@lifeos/ui-tokens";
import { appConfig } from "@/config/app";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SystemHealthCard } from "@/components/foundation/system-health-card";

const TOKEN_SWATCHES = [
  { name: "Primary Burgundy", hex: lightThemeColors.primary },
  { name: "Deep Wine", hex: lightThemeColors.deepWine },
  { name: "Champagne", hex: lightThemeColors.champagne },
  { name: "Muted Sage", hex: lightThemeColors.mutedSage },
  { name: "Ivory Canvas (Light)", hex: lightThemeColors.background },
  { name: "Plum Canvas (Dark)", hex: darkThemeColors.background },
] as const;

export default function FoundationHomePage() {
  return (
    <div className="space-y-8">
      <section className="space-y-2">
        <Badge variant="champagne">{appConfig.phase}</Badge>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {appConfig.name} — {appConfig.tagline}
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Web application shell initialized with Next.js 15 App Router, React 19, Tailwind CSS,
          shadcn/ui primitives, TanStack Query, React Hook Form, Zod, and the Burgundy Luxe design
          system.
        </p>
      </section>

      <SystemHealthCard />

      <section className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Burgundy Luxe Design Tokens</CardTitle>
            <CardDescription>
              Centralized in <code className="font-mono text-xs">@lifeos/ui-tokens</code> and shared
              across web and mobile.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {TOKEN_SWATCHES.map((swatch) => (
                <div
                  key={swatch.name}
                  className="rounded-md border border-border bg-background p-2.5"
                >
                  <div
                    className="h-8 w-full rounded-sm border border-border"
                    style={{ backgroundColor: swatch.hex }}
                  />
                  <p className="mt-2 text-xs font-medium text-foreground">{swatch.name}</p>
                  <p className="font-mono text-[11px] text-muted-foreground">{swatch.hex}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Architecture Boundaries</CardTitle>
            <CardDescription>
              Independent applications sharing typed contracts via pnpm workspaces.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <span className="font-medium text-foreground">Web Client</span>
              <span className="text-xs text-muted-foreground">Next.js 15 · React 19</span>
            </div>
            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <span className="font-medium text-foreground">Mobile Client</span>
              <span className="text-xs text-muted-foreground">Expo · Expo Router · React Native</span>
            </div>
            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <span className="font-medium text-foreground">Backend API</span>
              <span className="text-xs text-muted-foreground">FastAPI · SQLAlchemy 2 · Alembic</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-medium text-foreground">Data & Async</span>
              <span className="text-xs text-muted-foreground">PostgreSQL (pgvector) · Redis · Celery</span>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
