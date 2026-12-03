'use client'

import { useToast } from '@/hooks/use-toast'
import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react'
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from '@/components/ui/toast'

export function Toaster() {
  const { toasts } = useToast()

  return (
    <ToastProvider duration={5000} label="Thông báo">
      {toasts.map(function ({ id, title, description, action, ...props }) {
        const Icon = props.variant === 'destructive' ? CircleAlert : props.variant === 'warning' ? TriangleAlert : props.variant === 'success' ? CircleCheck : Info
        const iconColor = props.variant === 'destructive' ? 'bg-rose-50 text-rose-700' : props.variant === 'warning' ? 'bg-amber-50 text-amber-800' : props.variant === 'success' ? 'bg-emerald-50 text-emerald-700' : 'bg-secondary text-primary'
        return (
          <Toast key={id} {...props}>
            <div className="flex w-full min-w-0 items-start gap-3">
              <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${iconColor}`}><Icon className="size-5" aria-hidden="true" /></span>
              <div className="min-w-0 space-y-1 break-words pt-1">
              {title && <ToastTitle>{title}</ToastTitle>}
              {description && (
                <ToastDescription>{description}</ToastDescription>
              )}
              </div>
            </div>
            {action && <div className="ml-12 max-w-full">{action}</div>}
            <ToastClose />
          </Toast>
        )
      })}
      <ToastViewport label="Thông báo ({hotkey})" />
    </ToastProvider>
  )
}
