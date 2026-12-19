---
title: "A Rideable Elevator in UE5 Multiplayer Without Replicated Movement: One Replicated Trip Struct, the Car Posed From GetServerWorldTimeSeconds, and a Movable Car That Characters Use as Their Movement Base"
description: "How I built a two-stop elevator for a UE5 listen-server game: the server writes one replicated struct (from stop, to stop, start time on the server clock), every machine computes the car's height from GetServerWorldTimeSeconds with a SmoothStep ease, replicated movement is off, and the car's components are Movable so CharacterMovement uses it as a movement base and ticks the rider after the car. Test: 0.0 cm spread between rider and car over 77 samples of a 39 m ride."
date: 2026-12-21
publishAt: 2026-12-21
workedOn: 2026-11-13
track: "Elevator"
category: "Build Logs"
sidebar: "Server-Clock Elevator"
image: /blog/pseudo-elevator-c.jpg
outline: deep
tags: [UE5, Multiplayer, Character Movement, Replication, Level Design, C++]
---

# A Rideable Elevator in UE5 Multiplayer Without Replicated Movement: One Replicated Trip Struct, the Car Posed From GetServerWorldTimeSeconds, and a Movable Car That Characters Use as Their Movement Base

The first stage of PSEUDO has a lift shaft about 39 m deep, and I wanted a car that actually travels in it: step in, press Interact, ride to the other landing, or call the car from either landing. In multiplayer an elevator has two jobs that are easy to get wrong. Every machine has to see the car in the same place at the same time, and a character standing on it has to ride without jitter or falling through. The short version of what worked: replicate the trip once (from, to, start time on the server clock) and let each machine compute the car's height itself, then make the car's components Movable so the Character Movement Component treats the car as the rider's base. In my test the rider stayed exactly 92.7 cm above the car's pivot for the whole ride, with no spread at all.

<figure>
  <img src="/blog/pseudo-elevator-c.jpg" alt="The elevator car parked at the top stop inside the shaft frame, under the roof, level with the bridge landing." loading="lazy">
  <figcaption>The car at the top stop inside the shaft frame, level with the bridge landing (editor view).</figcaption>
</figure>

This uses the same idea as the doors and platforms in my [puzzle kit](./2026-11-23-pseudo-puzzle-gimmick-signal-system), which also move from the server clock. That post is about signals and puzzle logic. This one is about a moving floor that players stand on, where the movement base matters as much as the replication.

## The "elevator" in the map was four static cars

The environment pack had an elevator shaft, and the outliner showed a list of actors with one shared label prefix, so I expected a single merged mesh. It turned out to be separate static mesh actors: a shaft base, shaft segments every 200 cm, two static cars (one near the bottom, one at the top) and two static car gates.

None of that could move, and parts of it were in the way. The bottom static car stood 98 cm above the landing, so you couldn't walk into it. The bottom gate closed the door side of the car, and the top gate floated 200 cm above the top car. I deleted the two cars and the two gates and left the shaft segments alone. The moving car replaces them.

I copied the car mesh out of the pack into the project's own folder with its material and textures, so the level has no references into the read-only pack folder. That cost 287 MB in the repo, mostly concrete detail textures pulled in by the pack's master material. For one prop that is a lot, and a lighter material for the car is on the list.

## Measuring the two stops

The stop heights came from line traces around the shaft, against both simple and complex collision:

| What | Z (cm) |
|---|---|
| Shaft floor | -3430 |
| Bottom landing (metal plate in front of the door) | -3428 |
| Top landing (bridge level) | 471 |
| Car floor above its pivot | +2 |

So the car's pivot stops at -3432 at the bottom (its floor flush with the shaft floor) and at 471 at the top (its floor 2 cm above the landing). That is a travel height of 3903 cm. I set the trip to 10 s with a SmoothStep start and stop, about 3.9 m/s on average. The car keeps the old static cars' position and yaw, so it fits the shaft without moving any walls.

## The server writes one struct, every machine poses the car

The car actor is the elevator. Its placed location is the bottom stop, and the top stop is the bottom plus `TravelHeight`. When someone asks for a trip, the server writes a single replicated struct:

```cpp
bool APseudoElevator::RequestStop(int32 Stop)
{
	Stop = FMath::Clamp(Stop, 0, 1);
	if (!HasAuthority() || IsMoving() || Move.ToStop == Stop)
	{
		return false;
	}
	FPseudoElevatorMove NewMove;
	NewMove.FromStop = Move.ToStop;
	NewMove.ToStop = static_cast<int8>(Stop);
	NewMove.StartTime = GetServerTime();
	Move = NewMove;
	...
	OnRep_Move();
	return true;
}
```

`StartTime` is on the server clock. Every machine, the server included, then computes the car's position in `Tick` from `GameState->GetServerWorldTimeSeconds()`:

```cpp
void APseudoElevator::ApplyAlpha(float Alpha)
{
	const float Eased = MoveCurve ? FMath::Clamp(MoveCurve->GetFloatValue(Alpha), 0.f, 1.f) : FMath::SmoothStep(0.f, 1.f, Alpha);
	SetActorLocation(FMath::Lerp(GetStopLocation(Move.FromStop), GetStopLocation(Move.ToStop), Eased));
}
```

`SetReplicatingMovement(false)` is set on the car, so there is no stream of position updates. A client that receives the struct late, or joins mid-trip, computes where the car is now and continues from there. Tick is only on while the car is moving: `OnRep_Move` turns it on, arrival turns it off.

A few things follow from this design:

- The network cost of a 10 s trip is one small struct, sent once.
- There is no server position for the client's car to chase. Its height is a function of the shared clock.
- The ease is a `CurveFloat` if one is set, and `SmoothStep` otherwise, so a different speed profile is a data change.

## Why the rider doesn't jitter

The part I was less sure about was the character standing in the car. If the car moved after the character in a frame, the character would be a frame behind it, and you would get jitter or a short fall every frame on the way down.

The car's root and its mesh are **Movable**. With a Movable component under its feet, the [Character Movement Component](https://dev.epicgames.com/documentation/en-us/unreal-engine/understanding-networked-movement-in-the-character-movement-component-for-unreal-engine) takes the car as the character's movement base. It then moves the character with the base, and it adds the car's tick as a prerequisite of the character's movement tick. So in every frame the car moves first and the rider follows in the same frame.

I didn't write any attach code or special rider logic. The car only has to move in `Tick`, and its components have to be Movable.

## Interact inside the car, call panels on the landings

Inside the car, the interact prompt reads "Go up" or "Go down" and sends the car to the other stop. The car is not focusable while it is moving. This goes through the interaction component the game already had: F or L2, a HUD prompt, and a server re-check of distance and of whether interaction is allowed (by default not while enemies are nearby).

<figure>
  <img src="/blog/pseudo-elevator-01.jpg" alt="Standing inside the elevator car in play mode, the interact prompt [F] Go up in the middle of the screen." loading="lazy">
  <figcaption>The prompt inside the car during play: [F] Go up.</figcaption>
</figure>

Each landing has a call panel actor that points at the car and names its stop. It shows "Call elevator" and is focusable only while the car is parked at the other stop. For now the panels are placeholder cubes.

The whole flow:

```
F (local) -> interaction component -> ServerInteract (re-check)
  -> elevator or call panel Interact -> RequestStop (server)
  -> Move replicated -> OnRep_Move (all machines) -> Tick: location = lerp(stop A, stop B, ease(t / TravelTime))
  -> rider's CharacterMovement follows its base (the car) every frame -> arrival: tick off
```

## What the test rides showed

I tested on a listen server with one player, scripted: the interact input was injected for one frame, and positions were sampled every 0.25 s.

| What | Result |
|---|---|
| Interact in the car at the bottom | trip 0 -> 1 in 10.0 s, car from -3432 to 471; player z 563.6 at the top |
| Interact again at the top | trip 1 -> 0, car back at -3432; player z -3339.3 |
| Rider height above the car over 77 moving samples | min 92.7, max 92.7 cm (0.0 cm spread); movement base was the elevator the whole time; movement mode Walking the whole time |
| Call from the top landing, car at the bottom | the top call panel took the interact, car went up to 471 in 10.0 s |
| Call from the bottom landing, car at the top | the bottom call panel took it, car went down to -3432 |

There were no interact rejections. The 0.0 cm spread is the number I cared about: the rider never lost the car as its base and never switched to falling, so there was no frame where the car had moved and the character hadn't.

I did not test it with a second client. The stage map is meant for one player for now. The trip replicates as a start time and a direction, which is the same pattern as the puzzle kit's movers.

## Building the same thing in your project

1. Make the moving floor an actor whose position is a function of time: two stops, a travel time and an ease.
2. On the server, write one replicated struct per trip: from, to and a start time from the server clock. Don't replicate movement.
3. In `Tick`, on every machine, compute the position from `GetServerWorldTimeSeconds()` and the struct. Turn tick on in the OnRep and off on arrival.
4. Make the root and the floor mesh Movable. Then the Character Movement Component uses it as the movement base and ticks riders after it. Check the rider's movement base and movement mode while riding. If the mode ever flips to falling, something is moving the floor after the character.
5. Refuse a new trip while one is running, and re-check every interact on the server.

## Still open

- The car and the landings have no doors or gates. While the car is at the other stop, the shaft is open, and from the top landing that is a 39 m drop. A gate on the car, gates on the landings or a blocking volume while the car is away would all work.
- There is no crush safety. A pawn standing in the empty shaft when the car comes down is only pushed out by depenetration.
- The call panels are placeholder cubes with no button mesh, light or sound, and the car has no sounds or motion effects yet.
- The copied material is heavy for a single prop.
