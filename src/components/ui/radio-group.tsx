"use client"

import { Radio as RadioPrimitive } from "@base-ui/react/radio"
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group"

import { cn } from "@/lib/utils"

/**
 * Grupo de opções excludentes. As setas trocam a opção e o Tab entra e sai do grupo (o base-ui faz o roving focus).
 * O item não tem aparência própria além do foco: quem usa desenha a opção (cartão, linha) por `className`/`children`
 * e lê o estado por `data-checked`.
 */
function RadioGroup<Value = string>({ className, ...props }: RadioGroupPrimitive.Props<Value>) {
  return <RadioGroupPrimitive data-slot="radio-group" className={cn("grid gap-2", className)} {...props} />
}

function RadioGroupItem({ className, ...props }: RadioPrimitive.Root.Props) {
  return (
    <RadioPrimitive.Root
      data-slot="radio-group-item"
      className={cn(
        "group/radio cursor-pointer outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
}

/** O círculo da opção: vazio, ou com o ponto quando marcada. */
function RadioGroupMarca({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-4 shrink-0 items-center justify-center rounded-full border border-input group-data-checked/radio:border-primary",
        className
      )}
    >
      <RadioPrimitive.Indicator className="size-2 rounded-full bg-primary" />
    </span>
  )
}

export { RadioGroup, RadioGroupItem, RadioGroupMarca }
