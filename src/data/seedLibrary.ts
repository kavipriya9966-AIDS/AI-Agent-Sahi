import type { LibraryItem } from '../types';

export const SEED_LIBRARY_ITEMS: LibraryItem[] = [
  {
    id: 'sample-quadratic-quiz',
    type: 'quiz',
    title: 'Quadratic Equations Step-by-Step Check',
    summary: 'Practice factoring, discriminant reasoning, and checking roots with full worked explanations.',
    subject: 'Mathematics',
    role: 'school',
    languageCode: 'en',
    createdAt: '2026-12-18T10:00:00.000Z',
    isSample: true,
    resource: {
      title: 'Quadratic Equations Step-by-Step Check',
      summary: 'Test your understanding of factoring quadratics, reading the discriminant, and verifying solutions.',
      estimatedMinutes: 8,
      questions: [
        {
          id: 'q1',
          type: 'multiple_choice',
          question: 'What are the solutions to x² - 5x + 6 = 0?',
          options: ['x = 2 and x = 3', 'x = -2 and x = -3', 'x = 1 and x = 6', 'x = -1 and x = 6'],
          correctAnswer: 'x = 2 and x = 3',
          explanation: 'We need two numbers that multiply to +6 and add to -5. Those are -2 and -3, so (x - 2)(x - 3) = 0, giving x = 2 and x = 3.',
          hint: 'Look for two factors of 6 whose sum is -5.',
        },
        {
          id: 'q2',
          type: 'multiple_choice',
          question: 'If the discriminant (b² - 4ac) equals 0, how many distinct real roots does the quadratic have?',
          options: ['One repeated real root', 'Two distinct real roots', 'No real roots', 'Infinitely many roots'],
          correctAnswer: 'One repeated real root',
          explanation: 'In the quadratic formula (-b ± √(b² - 4ac)) / 2a, when the value under the square root is 0, ±0 collapses to a single repeated root x = -b / 2a.',
          hint: 'Think about what happens to ±√0 in the quadratic formula.',
        },
        {
          id: 'q3',
          type: 'short_answer',
          question: 'For the equation 2x² + 4x - 6 = 0, what is the value of the coefficient a?',
          correctAnswer: '2',
          explanation: 'In standard form ax² + bx + c = 0, a is the coefficient in front of x². Here a = 2, b = 4, and c = -6.',
          hint: 'Match the equation to ax² + bx + c = 0.',
        },
      ],
    },
  },
  {
    id: 'sample-photosynthesis-plan',
    type: 'lesson_plan',
    title: 'Photosynthesis: Light to Chemical Energy',
    summary: 'A balanced 45-minute classroom lesson connecting everyday food webs to chloroplasts and balanced equations.',
    subject: 'Biology',
    role: 'teacher',
    languageCode: 'en',
    createdAt: '2026-12-16T09:30:00.000Z',
    isSample: true,
    resource: {
      title: 'Photosynthesis: Light to Chemical Energy',
      summary: 'Hands-on visual sequence guiding learners from plant mass mysteries to the light-dependent and Calvin cycles.',
      estimatedMinutes: 45,
      objectives: [
        'Explain why plants gain most of their dry mass from atmospheric carbon dioxide rather than soil.',
        'Identify the reactants (CO₂, H₂O, light energy) and products (glucose, O₂) of photosynthesis.',
        'Distinguish the roles of light-dependent reactions and the Calvin cycle inside the chloroplast.',
      ],
      prerequisites: [
        'Basic understanding of plant cells and organelles (chloroplast, leaf stomata).',
        'Ability to read a simple chemical equation.',
      ],
      materials: [
        'Whiteboard or projector diagram of leaf cross-section',
        'Two-color index cards for reactant/product sorting',
        'Short exit-ticket slips',
      ],
      segments: [
        {
          phase: 'Warm-up Hook: Where does a tree get its weight?',
          durationMinutes: 7,
          teacherAction: 'Pose the classic question: when an acorn grows into a giant oak tree, where does most of its new mass come from—soil, water, or air?',
          studentActivity: 'Students vote silently, then defend their guess with a partner for two minutes.',
          keyNotes: 'Expect most learners to guess soil; revisit their vote after Step 2 to highlight the conceptual shift.',
        },
        {
          phase: 'Direct Concept Mapping',
          durationMinutes: 15,
          teacherAction: 'Trace the balanced equation 6CO₂ + 6H₂O + light → C₆H₁₂O₆ + 6O₂ across a labeled leaf and chloroplast sketch.',
          studentActivity: 'Students annotate the inputs entering via roots and stomata and label where oxygen exits.',
          keyNotes: 'Contrast light-dependent reactions (thylakoids) with sugar synthesis (stroma).',
        },
        {
          phase: 'Card Sort & Peer Check',
          durationMinutes: 15,
          teacherAction: 'Circulate and ask probing questions about what happens if light is removed while CO₂ remains available.',
          studentActivity: 'Pairs arrange reactant/product cards into a flowchart and explain one step aloud to another pair.',
        },
        {
          phase: 'Exit Ticket & Reflection',
          durationMinutes: 8,
          teacherAction: 'Collect brief written answers explaining the acorn question using evidence from today’s equation.',
          studentActivity: 'Students write a 2-sentence explanation and note one remaining doubt.',
        },
      ],
      assessment: [
        'Formative check during the pair flowchart explanation.',
        'Exit ticket scored for accurate naming of CO₂ as the primary source of carbon mass.',
      ],
      differentiation: 'Provide partially filled equation frames for learners needing scaffolding, and challenge advanced students to compare photosynthesis with cellular respiration as complementary energy cycles.',
    },
  },
  {
    id: 'sample-bst-guide',
    type: 'explanation',
    title: 'Binary Search Trees: Search, Insert & Balance',
    summary: 'Step-by-step college computer science walkthrough covering BST invariants, Python code, and time complexity.',
    subject: 'Computer Science',
    role: 'college',
    languageCode: 'en',
    createdAt: '2026-12-14T15:15:00.000Z',
    isSample: true,
    markdown: `### Core Idea
A **Binary Search Tree (BST)** organizes values so every comparison cuts the remaining search space down—just like searching for a word in a dictionary.

Every node follows one strict rule (the **BST invariant**):
- All keys in the **left subtree** are strictly smaller than the node’s key.
- All keys in the **right subtree** are strictly larger than the node’s key.

### Step 1: Searching Step by Step
To look up a target key \`k\` starting at the \`root\`:
1. If the current node is empty (\`None\`), the key is not in the tree.
2. If \`k == node.val\`, return the node.
3. If \`k < node.val\`, move to \`node.left\`.
4. Otherwise, move to \`node.right\`.

### Step 2: Clean Python Implementation
\`\`\`python
class Node:
    def __init__(self, val):
        self.val = val
        self.left = None
        self.right = None

def search(root, target):
    curr = root
    while curr is not None:
        if target == curr.val:
            return curr
        curr = curr.left if target < curr.val else curr.right
    return None
\`\`\`

### Step 3: Time Complexity & Edge Case
| Case | Tree Shape | Time Complexity |
| :--- | :--- | :--- |
| Balanced tree | Height ≈ log₂(n) | **O(log n)** |
| Worst case (sorted input) | Skewed linked list | **O(n)** |

**Key takeaway:** A plain BST is fast only when kept balanced. Self-balancing trees such as **AVL** or **Red-Black** trees enforce O(log n) height automatically during insertions and deletions.`,
  },
];
