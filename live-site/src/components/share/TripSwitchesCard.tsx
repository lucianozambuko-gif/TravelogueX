import { useTripSwitches } from "@/hooks/useTripSocial";
import SwitchRow from "@/components/share/SwitchRow";

/** The author's own switches for one trip: likes, comments and sharing. */
const TripSwitchesCard = ({ tripId }: { tripId: string }) => {
  const { switches, save, saving } = useTripSwitches(tripId);
  return (
    <div className="space-y-4">
      <SwitchRow
        label="Likes"
        hint="Members can like this trip."
        checked={switches.allow_likes}
        onChange={(on) => save({ ...switches, allow_likes: on })}
        disabled={saving}
      />
      <SwitchRow
        label="Comments"
        hint="Members can write comments. You can delete any of them."
        checked={switches.allow_comments}
        onChange={(on) => save({ ...switches, allow_comments: on })}
        disabled={saving}
      />
      <SwitchRow
        label="Sharing"
        hint="Shows a Share button for WhatsApp, Facebook and more."
        checked={switches.allow_sharing}
        onChange={(on) => save({ ...switches, allow_sharing: on })}
        disabled={saving}
      />
    </div>
  );
};

export default TripSwitchesCard;
