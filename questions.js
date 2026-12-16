const questions = [
  (answer) => {
    answer = answer.toLowerCase()
    if (answer.includes('internet') && !answer.includes('not')) return 0
    else if (answer.includes('internet') && answer.includes('not')) return 2
    else if (answer.includes('network')) return 3
    else {
      return 1
    }
  }
]
