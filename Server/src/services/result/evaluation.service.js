const roundMarks = (value) => Math.round(value * 100) / 100;

export async function evaluateAttemptInTransaction(tx, attempt) {
  const answersByQuestion = new Map(
    attempt.answers.map((answer) => [answer.questionId, answer])
  );
  let obtainedMarks = 0;

  for (const question of attempt.exam.questions) {
    const answer = answersByQuestion.get(question.id);

    if (question.questionType === "WRITTEN") {
      if (answer?.writtenAnswer?.trim() && answer.awardedMarks === null) {
        return null;
      }
      obtainedMarks += Number(answer?.awardedMarks || 0);
      continue;
    }

    const selectedOption = question.options.find(
      (option) => option.id === answer?.selectedOptionId
    );
    if (selectedOption) {
      obtainedMarks += selectedOption.isCorrect
        ? Number(question.marks)
        : -Number(question.negativeMarks);
    }
  }

  obtainedMarks = roundMarks(Math.max(0, obtainedMarks));
  const totalMarks = Number(attempt.exam.totalMarks);
  const percentage = totalMarks > 0
    ? roundMarks((obtainedMarks / totalMarks) * 100)
    : 0;

  const result = await tx.examResult.upsert({
    where: { attemptId: attempt.id },
    create: {
      examId: attempt.examId,
      studentId: attempt.studentId,
      attemptId: attempt.id,
      obtainedMarks,
      totalMarks,
      percentage,
    },
    update: {
      obtainedMarks,
      totalMarks,
      percentage,
      evaluatedAt: new Date(),
    },
  });

  await tx.examAttempt.update({
    where: { id: attempt.id },
    data: { status: "EVALUATED" },
  });

  return result;
}

export async function evaluateAttempt(attemptId) {
  return prisma.$transaction(async (tx) => {
    const attempt = await tx.examAttempt.findUnique({
      where: { id: attemptId },
      include: {
        exam: {
          include: {
            questions: {
              include: { options: true },
            },
          },
        },
        answers: true,
      },
    });

    if (!attempt || attempt.status === "IN_PROGRESS") {
      return null;
    }

    return evaluateAttemptInTransaction(tx, attempt);
  });
}
