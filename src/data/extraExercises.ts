/**
 * Basic exercises that the GIF dataset does not include (plank, hip thrust, face pull ...). They have
 * no picture, but the programs and the plan builder need them.
 */
export interface ExtraExercise {
    sourceId: string;
    name: string;
    category: string;
    type: string;
    target: string;
    instructions: string[];
}

const make = (id: number, name: string, category: string, type: string, target: string, ...instructions: string[]): ExtraExercise => ({
    sourceId: `atheon-${String(id).padStart(3, '0')}`, name, category, type, target, instructions,
});

export const EXTRA_EXERCISES: ExtraExercise[] = [
    make(1, 'Face Pull', 'Shoulders', 'Cable', 'Delts', 'Set a rope at about face height and hold one end in each hand.', 'Pull the rope towards your face, elbows high, and let your hands move apart.', 'Squeeze the back of your shoulders, then return slowly.'),
    make(2, 'Bodyweight Squat', 'Legs', 'Bodyweight', 'Quads', 'Stand with your feet about shoulder-width apart.', 'Sit down and back, keeping your heels on the floor and chest up.', 'Push through your whole foot to stand up.'),
    make(3, 'Plank', 'Core', 'Bodyweight', 'Abs', 'Rest on your forearms and toes with your elbows under your shoulders.', 'Keep a straight line from head to heels and tighten your stomach and glutes.', 'Hold and keep breathing. Stop when your hips start to drop.'),
    make(4, 'Side Plank', 'Core', 'Bodyweight', 'Abs', 'Lie on your side and rest on one forearm, elbow under your shoulder.', 'Lift your hips so your body makes a straight line.', 'Hold, then do the other side.'),
    make(5, 'Barbell Hip Thrust', 'Legs', 'Barbell', 'Glutes', 'Sit with your upper back against a bench and a padded bar over your hips.', 'Push through your heels until your hips are level with your knees and shoulders.', 'Squeeze your glutes at the top, then lower slowly.'),
    make(6, 'Dumbbell Hip Thrust', 'Legs', 'Dumbbell', 'Glutes', 'Sit with your upper back against a bench and a dumbbell on your hips.', 'Push through your heels until your hips are level with your knees and shoulders.', 'Squeeze your glutes at the top, then lower slowly.'),
    make(7, 'Band Pull Apart', 'Shoulders', 'Band', 'Delts', 'Hold a band in front of you at shoulder height with straight arms.', 'Pull it apart until it touches your chest.', 'Return slowly without letting it snap back.'),
    make(8, 'Box Jump', 'Legs', 'Other', 'Quads', 'Stand in front of a sturdy box.', 'Bend, swing your arms and jump onto the box, landing softly on both feet.', 'Stand tall, then step back down.'),
    make(9, 'Glute Kickback', 'Legs', 'Bodyweight', 'Glutes', 'Start on your hands and knees.', 'Push one foot up and back with the knee bent, without arching your back.', 'Squeeze at the top, lower, and repeat on both sides.'),
    make(10, 'Clam', 'Legs', 'Bodyweight', 'Abductors', 'Lie on your side with knees bent and feet together.', 'Lift the top knee while your feet stay touching.', 'Lower slowly and repeat on both sides.'),
    make(11, 'Bird Dog', 'Core', 'Bodyweight', 'Abs', 'Start on your hands and knees.', 'Reach one arm forward and the opposite leg back without twisting.', 'Pause, return and switch sides.'),
    make(12, 'Superman', 'Back', 'Bodyweight', 'Spine', 'Lie face down with your arms stretched out in front.', 'Lift your arms, chest and legs a little off the floor.', 'Pause, then lower slowly.'),
    make(13, 'Hollow Body Hold', 'Core', 'Bodyweight', 'Abs', 'Lie on your back and press your lower back into the floor.', 'Lift your shoulders and legs, arms by your ears.', 'Hold. Bend your knees if your lower back lifts up.'),
    make(14, 'Jumping Jacks', 'Cardio/Full Body', 'Bodyweight', 'Cardiovascular System', 'Stand with your feet together and arms at your sides.', 'Jump your feet apart while raising your arms overhead.', 'Jump back and repeat at a steady pace.'),
    make(15, 'High Knees', 'Cardio/Full Body', 'Bodyweight', 'Cardiovascular System', 'Run on the spot.', 'Bring each knee up to hip height and move your arms.', 'Stay light on your feet.'),
    make(16, 'Cable Woodchoppers', 'Core', 'Cable', 'Abs', 'Set a handle high and stand side-on to the cable.', 'Pull it down and across your body, turning your trunk and hips.', 'Return with control and repeat on both sides.'),
    make(17, 'Suitcase Carry', 'Core', 'Dumbbell', 'Abs', 'Hold one heavy dumbbell at your side.', 'Walk tall without leaning to either side.', 'Switch hands and repeat.'),
    make(18, 'Plate Pinch', 'Arms', 'Other', 'Forearms', 'Pinch a weight plate between your fingers and thumb.', 'Hold it at your side for time.', 'Switch hands.'),
    make(19, 'Dragon Flag', 'Core', 'Bodyweight', 'Abs', 'Lie on a bench and hold it behind your head.', 'Lift your body in one straight line, resting on your upper back.', 'Lower slowly without bending at the hips. This is an advanced move.'),
    make(20, 'Toes to Bar', 'Core', 'Bodyweight', 'Abs', 'Hang from a pull-up bar.', 'Lift your feet up to touch the bar.', 'Lower with control and avoid swinging.'),
    make(21, 'Windshield Wipers', 'Core', 'Bodyweight', 'Abs', 'Hang from a bar, or lie on your back, with your legs up.', 'Turn your legs from side to side with control.', 'Keep your shoulders still.'),
    make(22, 'Landmine Rotation', 'Core', 'Barbell', 'Abs', 'Hold the free end of a landmine bar with both hands in front of you.', 'Move it from one hip to the other in an arc, arms almost straight.', 'Turn your trunk with control.'),
    make(23, 'Cat Stretch', 'Back', 'Bodyweight', 'Spine', 'Start on your hands and knees.', 'Round your back up, then let it gently sink.', 'Move slowly with your breathing.'),
    make(24, 'Groin and Back Stretch', 'Legs', 'Bodyweight', 'Adductors', 'Sit with the soles of your feet together.', 'Hold your feet and lean forward gently.', 'Hold and breathe.'),
    make(25, '90/90 Hamstring', 'Legs', 'Bodyweight', 'Hamstrings', 'Lie on your back with one hip and knee bent to 90 degrees.', 'Straighten that knee until you feel a gentle stretch.', 'Lower and repeat on both sides.'),
    make(26, 'Kneeling Hip Flexor Stretch', 'Legs', 'Bodyweight', 'Quads', 'Kneel on one knee with the other foot in front.', 'Push your hips forward gently, staying tall.', 'Hold, then switch sides.'),
    make(27, 'Ankle Dorsiflexion', 'Legs', 'Bodyweight', 'Calves', 'Stand facing a wall with one foot a little way back from it.', 'Push your knee towards the wall while your heel stays down.', 'Repeat on both sides.'),
    make(28, 'Broad Jump', 'Legs', 'Bodyweight', 'Quads', 'Stand with your feet hip-width apart.', 'Swing your arms and jump forward as far as you can.', 'Land softly on both feet and reset.'),
    make(29, 'Wall Ball', 'Cardio/Full Body', 'Other', 'Cardiovascular System', 'Hold a medicine ball at your chest facing a wall.', 'Squat, then stand up fast and throw the ball up at the wall.', 'Catch it and go straight into the next squat.'),
    make(30, 'Rowing, Stationary', 'Cardio/Full Body', 'Machine', 'Cardiovascular System', 'Strap your feet in and hold the handle.', 'Push with your legs, lean back slightly, then pull to your ribs.', 'Return arms first, then hips, then knees.'),
    make(31, 'Bicycling', 'Cardio/Full Body', 'Machine', 'Cardiovascular System', 'Set the seat so your knee stays slightly bent at the bottom.', 'Cycle at a pace you can keep for the whole time.'),
    make(32, 'Band Hip Adductions', 'Legs', 'Band', 'Adductors', 'Fix a band at ankle height and loop it around the near ankle.', 'Pull that leg across the front of your body.', 'Return slowly and repeat on both sides.'),
    make(33, 'Kettlebell One-Legged Deadlift', 'Legs', 'Kettlebell', 'Hamstrings', 'Stand on one leg holding a kettlebell.', 'Hinge at the hips, letting the other leg go back, with a flat back.', 'Stand back up by squeezing your glutes.'),
    make(34, 'Wall Sit', 'Legs', 'Bodyweight', 'Quads', 'Lean against a wall and slide down until your knees are at about 90 degrees.', 'Hold with your back flat on the wall.'),
    make(35, 'Brisk Walk', 'Cardio/Full Body', 'Bodyweight', 'Cardiovascular System', 'Walk fast enough that your breathing gets deeper, but you can still talk.', 'Stand tall and swing your arms.', 'Outside, in a corridor or on the spot all work.'),
];
