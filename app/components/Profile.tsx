"use client";

import { useState } from "react";
import { useClerk, useUser } from "@clerk/nextjs";
import { ChevronDown, LogOut } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";

export default function Profile() {
  const { user, isLoaded } = useUser();
  const { signOut } = useClerk();
  const [pending, setPending] = useState(false);

  if (!isLoaded) return <Skeleton className="size-9 rounded-full" />;
  if (!user) return null;

  const email = user.primaryEmailAddress?.emailAddress;
  const name = user.fullName?.trim() || user.username || email || "Teacher";
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  async function handleSignOut() {
    setPending(true);
    try {
      await signOut({ redirectUrl: "/" });
    } catch {
      setPending(false);
      toast.error("Couldn’t log out. Please try again.");
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="group gap-1 rounded-full has-[>svg]:px-0.5"
          aria-label="Open account menu"
          disabled={pending}
        >
          <Avatar>
            <AvatarImage src={user.imageUrl} alt="" />
            <AvatarFallback className="bg-primary/10 text-primary text-xs">
              {initials}
            </AvatarFallback>
          </Avatar>
          <ChevronDown className="text-muted-foreground size-3.5 transition-transform group-data-[state=open]:rotate-180" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        collisionPadding={12}
        className="w-64 max-w-[calc(100vw-1.5rem)]"
      >
        <DropdownMenuLabel className="grid gap-0.5">
          <span className="truncate" title={name}>
            {name}
          </span>
          {email && email !== name && (
            <span
              className="text-muted-foreground truncate text-xs font-normal"
              title={email}
            >
              {email}
            </span>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={handleSignOut}>
          <LogOut /> Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
