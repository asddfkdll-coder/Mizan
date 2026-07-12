import { cn } from "@/lib/utils";
import {
  Calculator,
  User,
  Calendar,
  CreditCard,
  FileText,
  HelpCircle,
  AlertTriangle,
  CheckCircle2,
  BookOpen,
  ArrowRightLeft,
} from "lucide-react";
import type { AccountingOperationPreview } from "@/types/chat";

interface OperationPreviewProps {
  operation: AccountingOperationPreview;
}

export function OperationPreview({ operation }: OperationPreviewProps) {
  if (!operation) return null;

  const typeConfig = getTypeConfig(operation.type);

  return (
    <div className="bg-white border rounded-xl overflow-hidden shadow-sm">
      {/* Header */}
      <div
        className={cn(
          "px-4 py-3 flex items-center justify-between",
          typeConfig.bgColor,
          typeConfig.textColor
        )}
      >
        <div className="flex items-center gap-2">
          {typeConfig.icon}
          <span className="font-semibold text-sm">{typeConfig.label}</span>
        </div>
        <div className="flex items-center gap-2">
          {operation.confidence > 0.7 ? (
            <CheckCircle2 size={14} className="text-green-600" />
          ) : (
            <AlertTriangle size={14} className="text-amber-600" />
          )}
          <span className="text-xs font-medium">
            {Math.round(operation.confidence * 100)}% ثقة
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="p-4 space-y-3">
        {/* Amount */}
        {operation.amount && (
          <div className="flex items-center justify-between p-2.5 bg-gray-50 rounded-lg">
            <div className="flex items-center gap-2 text-gray-600">
              <Calculator size={14} />
              <span className="text-xs">المبلغ</span>
            </div>
            <span className="font-bold text-lg text-gray-900">
              {operation.amount.value.toLocaleString("ar-SA")}{" "}
              <span className="text-sm font-normal text-gray-500">
                {operation.amount.currency}
              </span>
            </span>
          </div>
        )}

        {/* Details grid */}
        <div className="grid grid-cols-2 gap-2">
          {operation.party && (
            <DetailItem
              icon={<User size={12} />}
              label={getPartyTypeLabel(operation.party.type)}
              value={operation.party.name}
            />
          )}

          {operation.date && (
            <DetailItem
              icon={<Calendar size={12} />}
              label="التاريخ"
              value={operation.date.isApproximate ? "تقريبي" : new Date(operation.date.value).toLocaleDateString("ar-SA")}
            />
          )}

          {operation.paymentMethod && (
            <DetailItem
              icon={<CreditCard size={12} />}
              label="طريقة الدفع"
              value={getPaymentMethodLabel(operation.paymentMethod)}
            />
          )}

          {operation.debitAccount && (
            <DetailItem
              icon={<ArrowRightLeft size={12} />}
              label="من حساب"
              value={operation.debitAccount}
            />
          )}

          {operation.creditAccount && (
            <DetailItem
              icon={<ArrowRightLeft size={12} />}
              label="إلى حساب"
              value={operation.creditAccount}
            />
          )}

          {operation.description && (
            <div className="col-span-2">
              <DetailItem
                icon={<FileText size={12} />}
                label="الوصف"
                value={operation.description}
              />
            </div>
          )}
        </div>

        {/* Missing fields */}
        {operation.missingFields.length > 0 && (
          <div className="border-t pt-3">
            <div className="flex items-center gap-1.5 text-amber-600 mb-2">
              <HelpCircle size={14} />
              <span className="text-xs font-medium">بيانات ناقصة</span>
            </div>
            <div className="space-y-1">
              {operation.missingFields
                .filter((f) => f.priority === "required")
                .map((field, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2 text-xs text-gray-600 bg-amber-50 p-2 rounded-lg"
                  >
                    <AlertTriangle size={12} className="text-amber-500 mt-0.5 flex-shrink-0" />
                    <span>{field.question}</span>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* Status */}
        {operation.missingFields.length === 0 && (
          <div className="border-t pt-3">
            <div className="flex items-center gap-2 text-green-600 text-sm">
              <CheckCircle2 size={16} />
              <span>العملية جاهزة للمراجعة والموافقة</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function DetailItem({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-2 p-2 bg-gray-50 rounded-lg">
      <div className="text-gray-400 mt-0.5">{icon}</div>
      <div>
        <p className="text-[10px] text-gray-400 leading-tight">{label}</p>
        <p className="text-xs font-medium text-gray-800 leading-tight mt-0.5">
          {value}
        </p>
      </div>
    </div>
  );
}

function getTypeConfig(type: string): {
  label: string;
  icon: React.ReactNode;
  bgColor: string;
  textColor: string;
} {
  const configs: Record<string, ReturnType<typeof getTypeConfig>> = {
    expense: {
      label: "مصروف",
      icon: <Calculator size={16} />,
      bgColor: "bg-red-50",
      textColor: "text-red-700",
    },
    revenue: {
      label: "إيراد",
      icon: <Calculator size={16} />,
      bgColor: "bg-green-50",
      textColor: "text-green-700",
    },
    purchase: {
      label: "شراء",
      icon: <BookOpen size={16} />,
      bgColor: "bg-blue-50",
      textColor: "text-blue-700",
    },
    sale: {
      label: "بيع",
      icon: <BookOpen size={16} />,
      bgColor: "bg-emerald-50",
      textColor: "text-emerald-700",
    },
    transfer: {
      label: "تحويل",
      icon: <ArrowRightLeft size={16} />,
      bgColor: "bg-purple-50",
      textColor: "text-purple-700",
    },
    salary: {
      label: "مرتب",
      icon: <User size={16} />,
      bgColor: "bg-orange-50",
      textColor: "text-orange-700",
    },
    rent: {
      label: "إيجار",
      icon: <BookOpen size={16} />,
      bgColor: "bg-teal-50",
      textColor: "text-teal-700",
    },
    invoice: {
      label: "فاتورة",
      icon: <FileText size={16} />,
      bgColor: "bg-indigo-50",
      textColor: "text-indigo-700",
    },
    tax: {
      label: "ضريبة",
      icon: <Calculator size={16} />,
      bgColor: "bg-rose-50",
      textColor: "text-rose-700",
    },
    default: {
      label: type,
      icon: <FileText size={16} />,
      bgColor: "bg-gray-50",
      textColor: "text-gray-700",
    },
  };

  return configs[type] || configs.default;
}

function getPartyTypeLabel(type: string): string {
  const labels: Record<string, string> = {
    customer: "العميل",
    vendor: "المورد",
    employee: "الموظف",
    bank: "البنك",
    cash: "الصندوق",
    other: "الطرف",
  };
  return labels[type] || type;
}

function getPaymentMethodLabel(method: string): string {
  const labels: Record<string, string> = {
    cash: "نقداً",
    bank_transfer: "تحويل بنكي",
    credit_card: "بطاقة ائتمان",
    debit_card: "بطاقة مدى",
    check: "شيك",
    online_payment: "دفع إلكتروني",
    unknown: "غير محدد",
  };
  return labels[method] || method;
}
