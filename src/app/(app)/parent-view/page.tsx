"use client";
import "../../family/family.css";
import { StudentView } from "../../family/student-view";

/** "View as parent": the student sees the exact screen a linked parent gets, on their own data. Read-only. */
export default function ParentView() {
  return (
    <div className="fm st" style={{ gap: 16 }}>
      <StudentView preview />
    </div>
  );
}
