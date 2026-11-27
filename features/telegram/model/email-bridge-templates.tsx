import { Package, Truck, MapPin, FileText, Zap, CheckCircle, Wand2 } from "lucide-react";

export interface EmailTemplate {
  id: string;
  name: string;
  icon: React.ReactNode;
  getContent: (loadNumber: string) => string;
}

/** Quick-fill email templates for the Telegram→Email bridge composer. */
export const EMAIL_TEMPLATES: EmailTemplate[] = [
  {
    id: "pickup",
    name: "Pickup",
    icon: <Package className="h-3.5 w-3.5" />,
    getContent: (loadNumber: string) => `Here is an update on ${loadNumber}

Truck got loaded.
BOL is attached.
Please check and confirm if we are good to go.

Best regards.`,
  },
  {
    id: "delivery",
    name: "Delivery",
    icon: <Truck className="h-3.5 w-3.5" />,
    getContent: (loadNumber: string) => `Here is an update on ${loadNumber}

Truck got unloaded.
POD is attached.
Please check and confirm if we are good to go with full payment.

Best regards.`,
  },
  {
    id: "arrived",
    name: "Arrived",
    icon: <MapPin className="h-3.5 w-3.5" />,
    getContent: (loadNumber: string) => `Here is an update on ${loadNumber}

We have arrived at the destination and are ready for the next steps.
Please advise on any specific instructions or requirements.

Best regards.`,
  },
];

export interface ImproveOption {
  label: string;
  icon: React.ReactNode;
  instruction: string;
}

/** AI "improve message" presets for the bridge composer. */
export const IMPROVE_OPTIONS: ImproveOption[] = [
  {
    label: "More professional",
    icon: <FileText className="h-3 w-3" />,
    instruction: "Make it more professional and formal",
  },
  {
    label: "More concise",
    icon: <Zap className="h-3 w-3" />,
    instruction: "Make it shorter and more concise",
  },
  {
    label: "Fix grammar",
    icon: <CheckCircle className="h-3 w-3" />,
    instruction: "Fix any grammar and spelling errors",
  },
  {
    label: "Friendlier tone",
    icon: <Wand2 className="h-3 w-3" />,
    instruction: "Make it friendlier and warmer in tone",
  },
];
