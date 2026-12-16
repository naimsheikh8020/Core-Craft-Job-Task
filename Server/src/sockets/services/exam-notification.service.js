export function getStudentBatchRoom(batchId) {
  return `batch:students:${batchId}`;
}

export function notifyBatchExamLive(io, exam) {
  const batchId = exam.batchId || exam.batch?.id;
  if (!batchId) {
    throw new Error("Cannot notify students without an examination batch");
  }

  io.to(getStudentBatchRoom(batchId)).emit("cc:exam_live", {
    id: exam.id,
    title: exam.title,
    description: exam.description,
    instructions: exam.instructions,
    status: "LIVE",
    startTime: exam.startTime,
    endTime: exam.endTime,
    durationSeconds: exam.durationSeconds,
    totalMarks: exam.totalMarks,
    passingMarks: exam.passingMarks,
    batch: exam.batch || { id: batchId },
    _count: exam._count,
  });
}
