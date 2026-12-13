"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import React, { useState } from "react";
import McqQuestions from "./McqQuestions";
import TrueFalse from "./TrueFalse";
import ShortAnswer from "./ShortAnswer";

import { Plus } from "lucide-react";

type questionType = "MCQ" | "True/False" | "shortAnswer";

function AddQuestion() {
  const [questionType, setQuestionType] = useState<questionType>("MCQ");

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button>
          <Plus /> Add question
        </Button>
      </DialogTrigger>

      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>Add question</DialogTitle>
        </DialogHeader>
        <Tabs
          defaultValue={questionType}
          onValueChange={(value) => setQuestionType(value as questionType)}
        >
          <TabsList className="w-full">
            <TabsTrigger className="max-sm:px-1 max-sm:text-xs" value="MCQ">
              <span className="sm:hidden">MCQ</span>
              <span className="hidden sm:inline">Multiple choice</span>
            </TabsTrigger>
            <TabsTrigger
              className="max-sm:px-1 max-sm:text-xs"
              value="True/False"
            >
              True/false
            </TabsTrigger>
            <TabsTrigger
              className="max-sm:px-1 max-sm:text-xs"
              value="shortAnswer"
            >
              Short answer
            </TabsTrigger>
          </TabsList>
          <TabsContent value="MCQ" className="mt-4">
            <McqQuestions />
          </TabsContent>
          <TabsContent value="True/False" className="mt-4">
            <TrueFalse />
          </TabsContent>
          <TabsContent value="shortAnswer" className="mt-4">
            <ShortAnswer />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

export default AddQuestion;
