import java.util.SplittableRandom;
import java.time.LocalDate;
class WeatherDraw {
  public static void main(String[] args) {
    LocalDate first = LocalDate.parse(args[0]);
    LocalDate last = LocalDate.parse(args[1]);
    for (LocalDate date = first; !date.isAfter(last); date = date.plusDays(1)) {
      System.out.println(date + " " + new SplittableRandom(date.toEpochDay()).nextInt(100));
    }
  }
}
