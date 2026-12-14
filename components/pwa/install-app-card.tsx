"use client";

import { CheckCircle2, Download, Smartphone } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { usePwaInstall } from "@/hooks/use-pwa-install";

export function InstallAppCard() {
  const { canNativeInstall, isIosSafari, isStandalone, promptInstall } =
    usePwaInstall();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Smartphone className="h-4 w-4 text-[#29D5F2]" />
          Install Exacta App
        </CardTitle>
        <CardDescription>
          Install Exacta on your phone or desktop to launch it like a standalone
          app.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isStandalone ? (
          <div className="flex items-center gap-2 text-sm text-[#37D99A]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Exacta is installed and running in standalone mode.</span>
          </div>
        ) : canNativeInstall ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#1E2630] bg-[#11151B] p-4">
            <div>
              <p className="text-sm font-medium text-[#E2E8F0]">
                Ready to install on this device
              </p>
              <p className="mt-0.5 text-xs text-[#A0ADB8]">
                Fast launch from your home screen with offline fallback support.
              </p>
            </div>
            <Button type="button" onClick={() => void promptInstall()}>
              <Download className="h-4 w-4" />
              Install Exacta
            </Button>
          </div>
        ) : isIosSafari ? (
          <div className="space-y-2 rounded-lg border border-[#1E2630] bg-[#11151B] p-4 text-sm text-[#A0ADB8]">
            <div className="flex items-center gap-2">
              <Badge variant="default">iPhone / iPad</Badge>
              <span className="font-medium text-[#E2E8F0]">
                Add to Home Screen via Safari
              </span>
            </div>
            <ol className="list-decimal space-y-1 pl-5 text-xs leading-relaxed">
              <li>
                Tap the <strong className="text-[#E2E8F0]">Share</strong> icon
                in Safari&apos;s toolbar.
              </li>
              <li>
                Select{" "}
                <strong className="text-[#E2E8F0]">Add to Home Screen</strong>,
                then tap <strong className="text-[#E2E8F0]">Add</strong>.
              </li>
            </ol>
          </div>
        ) : (
          <p className="rounded-lg border border-[#1E2630] bg-[#11151B] p-4 text-xs leading-relaxed text-[#A0ADB8]">
            To install Exacta: on Android Chrome tap the browser menu (⋮) and
            choose <strong className="text-[#E2E8F0]">Install app</strong>; on
            iPhone open this site in <strong className="text-[#E2E8F0]">Safari</strong>{" "}
            and tap <strong className="text-[#E2E8F0]">Share → Add to Home Screen</strong>; on
            desktop Chrome/Edge click the install icon in the address bar.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
