"use client";

import { useState, useEffect, Suspense } from "react";
import { signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

function SearchParamsHandler() {
  const searchParams = useSearchParams();
  useEffect(() => {
    const error = searchParams.get("error");
    if (error) {
      toast.error("Invalid credentials");
    }
  }, [searchParams]);
  return null;
}

function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
        callbackUrl: "/",
      });

      if (!result) {
        toast.error("Login failed. Please try again.");
        setLoading(false);
        return;
      }

      if (result.error) {
        toast.error("Invalid credentials");
      } else if (result.ok) {
        toast.success("Logged in successfully");
        window.location.href = "/";
      } else {
        toast.error("An unexpected error occurred");
      }
    } catch (error) {
      console.error("Login error:", error);
      toast.error("An error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-cloud px-4">
      <Card className="w-full max-w-md rounded-xl shadow-[0_2px_8px_rgba(26,26,26,0.08)] border-0">
        <CardHeader className="space-y-1 pb-6">
          <CardTitle className="text-display-sm font-medium text-ink">
            Airline Validation Platform
          </CardTitle>
          <CardDescription className="text-caption-md text-graphite">
            Enter your credentials to access the system
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-body-md text-ink">
                Email
              </Label>
              <Input
                id="email"
                type="email"
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 rounded-md border-steel bg-canvas text-ink placeholder:text-graphite focus:border-ink"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password" className="text-body-md text-ink">
                Password
              </Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 rounded-md border-steel bg-canvas text-ink placeholder:text-graphite focus:border-ink"
                required
              />
            </div>
            <Button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-md bg-primary text-on-primary font-semibold uppercase tracking-wide text-button-md hover:bg-primary-deep disabled:bg-steel"
            >
              {loading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                "Sign In"
              )}
            </Button>
          </form>
          <div className="mt-6 space-y-2 text-caption-md text-graphite">
            <p>admin@company.com / admin123</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <SearchParamsHandler />
      <LoginForm />
    </Suspense>
  );
}
