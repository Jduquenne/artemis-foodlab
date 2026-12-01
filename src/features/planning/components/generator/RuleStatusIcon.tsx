import { CheckCircle2, CircleAlert, CircleX } from "lucide-react";
import { RuleCheckStatus } from "../../../../core/domain/menuGenerator";

export interface RuleStatusIconProps {
  status: RuleCheckStatus;
}

export const RuleStatusIcon = ({ status }: RuleStatusIconProps) => {
  switch (status) {
    case "respected":
      return <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-green-600" />;
    case "partly":
      return <CircleAlert size={14} className="mt-0.5 shrink-0 text-amber-500" />;
    case "missed":
      return <CircleX size={14} className="mt-0.5 shrink-0 text-red-500" />;
  }
};
