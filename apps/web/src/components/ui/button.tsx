import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[3px] text-sm font-medium tracking-[0.01em] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:pointer-events-none disabled:opacity-40 cursor-pointer select-none",
  {
    variants: {
      variant: {
        primary:
          "bg-accent text-[#FBF8F1] hover:bg-accent-hover border border-accent-hover/40",
        secondary:
          "bg-elevated text-fg border border-line-default hover:bg-subtle hover:border-line-strong",
        outline:
          "bg-transparent text-fg border border-line-default hover:bg-subtle/60 hover:border-line-strong",
        ink:
          "bg-fg text-fg-inverse border border-fg hover:opacity-90",
        ghost: "bg-transparent text-fg-secondary hover:text-fg hover:bg-subtle/60",
        danger:
          "bg-danger-soft text-danger border border-danger/30 hover:bg-danger hover:text-[#FBF8F1]",
      },
      size: {
        xs: "h-7 px-2.5 text-xs",
        sm: "h-8 px-3.5 text-xs",
        md: "h-9 px-4 text-sm",
        lg: "h-11 px-6 text-sm font-medium",
        icon: "h-8 w-8 p-0",
        "icon-sm": "h-7 w-7 p-0",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { buttonVariants };
