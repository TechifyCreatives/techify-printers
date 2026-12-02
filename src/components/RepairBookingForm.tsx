import { useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { sendFormEmail } from "@/lib/notify";

const DEVICE_TYPES = [
  "Laptop",
  "Printer / Scanner",
  "Laptop accessory (charger, battery, keyboard, SSD)",
  "Other",
];

const repairSchema = z.object({
  device_type: z
    .string()
    .trim()
    .min(1, { message: "Please select a device type" })
    .max(100),
  issue_description: z
    .string()
    .trim()
    .min(10, { message: "Please describe the issue (min 10 characters)" })
    .max(2000, { message: "Description is too long (max 2000)" }),
  customer_name: z
    .string()
    .trim()
    .min(2, { message: "Please enter your full name" })
    .max(150),
  phone_number: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s-]{7,20}$/, {
      message: "Enter a valid phone number (e.g. 0722168507)",
    }),
});

type FormState = z.infer<typeof repairSchema>;

const initial: FormState = {
  device_type: "",
  issue_description: "",
  customer_name: "",
  phone_number: "",
};

export const RepairBookingForm = () => {
  const [form, setForm] = useState<FormState>(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = repairSchema.safeParse(form);
    if (!parsed.success) {
      const fieldErrors: Partial<Record<keyof FormState, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof FormState;
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      setErrors(fieldErrors);
      return;
    }

    setSubmitting(true);
    const [{ error }, emailed] = await Promise.all([
      supabase.from("repair_requests").insert({
        device_type: parsed.data.device_type,
        issue_description: parsed.data.issue_description,
        customer_name: parsed.data.customer_name,
        phone_number: parsed.data.phone_number,
      }),
      sendFormEmail("Repair request", {
        Device: parsed.data.device_type,
        Name: parsed.data.customer_name,
        Phone: parsed.data.phone_number,
        Issue: parsed.data.issue_description,
      }),
    ]);
    setSubmitting(false);

    if (error && !emailed) {
      toast.error("Could not submit your request. Please try again.");
      return;
    }

    setSuccess(true);
    setForm(initial);
    toast.success("Repair request submitted! We'll be in touch shortly.");
  };

  if (success) {
    return (
      <div className="rounded-2xl border bg-card p-8 md:p-10 text-center shadow-sm">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-primary/10 text-primary mb-4">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <h3 className="text-2xl font-bold mb-2">Request received!</h3>
        <p className="text-muted-foreground mb-6 max-w-md mx-auto">
          Thanks for reaching out. Our technicians will review your request and contact you
          shortly with the next steps.
        </p>
        <Button onClick={() => setSuccess(false)} variant="outline" className="rounded-full">
          Book another repair
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border bg-card p-6 md:p-8 shadow-sm space-y-5"
      noValidate
    >
      <div className="space-y-2">
        <Label htmlFor="device_type">Device type *</Label>
        <Select
          value={form.device_type}
          onValueChange={(v) => update("device_type", v)}
        >
          <SelectTrigger id="device_type" aria-invalid={!!errors.device_type}>
            <SelectValue placeholder="Select your device" />
          </SelectTrigger>
          <SelectContent>
            {DEVICE_TYPES.map((d) => (
              <SelectItem key={d} value={d}>
                {d}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {errors.device_type && (
          <p className="text-sm text-destructive">{errors.device_type}</p>
        )}
      </div>

      <div className="grid sm:grid-cols-2 gap-5">
        <div className="space-y-2">
          <Label htmlFor="customer_name">Full name *</Label>
          <Input
            id="customer_name"
            placeholder="Jane Doe"
            value={form.customer_name}
            onChange={(e) => update("customer_name", e.target.value)}
            maxLength={150}
            aria-invalid={!!errors.customer_name}
          />
          {errors.customer_name && (
            <p className="text-sm text-destructive">{errors.customer_name}</p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="phone_number">Phone number *</Label>
          <Input
            id="phone_number"
            type="tel"
            placeholder="0722 168 507"
            value={form.phone_number}
            onChange={(e) => update("phone_number", e.target.value)}
            maxLength={20}
            aria-invalid={!!errors.phone_number}
          />
          {errors.phone_number && (
            <p className="text-sm text-destructive">{errors.phone_number}</p>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="issue_description">Describe the issue *</Label>
        <Textarea
          id="issue_description"
          placeholder="e.g. My laptop screen is cracked, or my printer is not picking paper..."
          value={form.issue_description}
          onChange={(e) => update("issue_description", e.target.value)}
          maxLength={2000}
          rows={5}
          aria-invalid={!!errors.issue_description}
        />
        {errors.issue_description && (
          <p className="text-sm text-destructive">{errors.issue_description}</p>
        )}
      </div>

      <Button
        type="submit"
        size="lg"
        className="w-full sm:w-auto rounded-full"
        disabled={submitting}
      >
        {submitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Submitting...
          </>
        ) : (
          "Submit Repair Request"
        )}
      </Button>
      <p className="text-xs text-muted-foreground">
        By submitting, you agree to be contacted regarding this repair request.
      </p>
    </form>
  );
};
