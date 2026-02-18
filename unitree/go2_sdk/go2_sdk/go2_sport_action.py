import json

import rclpy
from rclpy.node import Node
from sensor_msgs.msg import Joy
from unitree_api.msg import Request, RequestHeader, RequestIdentity


class Go2SportAction(Node):
    """
    Map joystick button presses to Go2 sport actions.

    Uses rising-edge detection so a held button does not repeatedly spam actions.
    """

    SPORT_API_ID_RECOVERYSTAND = 1006
    SPORT_API_ID_STANDDOWN = 1005
    SPORT_API_ID_CLASSICWALK = 2049

    def __init__(self):
        super().__init__("go2_sport_action_node")

        # Controller mapping defaults for common Xbox layouts.
        self.declare_parameter("recovery_button", 0)      # A
        self.declare_parameter("standdown_button", 1)      # B
        self.declare_parameter("mode_enable_button", 5)    # RB
        self.declare_parameter("classic_walk_button", 3)   # Y
        self.declare_parameter("agile_walk_button", 2)     # X

        self.recovery_button = int(self.get_parameter("recovery_button").value)
        self.standdown_button = int(self.get_parameter("standdown_button").value)
        self.mode_enable_button = int(self.get_parameter("mode_enable_button").value)
        self.classic_walk_button = int(
            self.get_parameter("classic_walk_button").value
        )
        self.agile_walk_button = int(self.get_parameter("agile_walk_button").value)

        self.prev_buttons = []

        self.joy_subscription = self.create_subscription(
            Joy, "/joy", self.joy_callback, 10
        )
        self.sport_publisher = self.create_publisher(Request, "/api/sport/request", 10)

        self.get_logger().info("Go2 Sport Action Node initialized")

    def _button(self, buttons, index: int) -> int:
        if index < 0 or index >= len(buttons):
            return 0
        return buttons[index]

    def _rising_edge(self, buttons, index: int) -> bool:
        now = self._button(buttons, index)
        prev = self._button(self.prev_buttons, index)
        return now == 1 and prev == 0

    def joy_callback(self, msg: Joy):
        """Map joystick events to sport commands."""
        buttons = msg.buttons

        if self._rising_edge(buttons, self.recovery_button):
            self.send_sport_command(self.SPORT_API_ID_RECOVERYSTAND)
            self.get_logger().info("Sent Recovery Stand command")

        elif self._rising_edge(buttons, self.standdown_button):
            self.send_sport_command(self.SPORT_API_ID_STANDDOWN)
            self.get_logger().info("Sent Stand Down command")

        elif self._button(buttons, self.mode_enable_button) == 1 and self._rising_edge(
            buttons, self.classic_walk_button
        ):
            self.send_sport_command(
                self.SPORT_API_ID_CLASSICWALK, json.dumps({"data": True})
            )
            self.get_logger().info("Sent Classic Walk mode command")

        elif self._button(buttons, self.mode_enable_button) == 1 and self._rising_edge(
            buttons, self.agile_walk_button
        ):
            self.send_sport_command(
                self.SPORT_API_ID_CLASSICWALK, json.dumps({"data": False})
            )
            self.get_logger().info("Sent Agile Walk mode command")

        self.prev_buttons = list(buttons)

    def send_sport_command(self, api_id: int, parameter: str = ""):
        """Publish a command to the Go2 sport API."""
        request_msg = Request()
        request_msg.header = RequestHeader()
        request_msg.header.identity = RequestIdentity()
        request_msg.header.identity.api_id = api_id
        request_msg.parameter = parameter
        self.sport_publisher.publish(request_msg)


def main(args=None):
    """Run Go2SportAction node."""
    rclpy.init(args=args)

    node = None
    try:
        node = Go2SportAction()
        rclpy.spin(node)
    except Exception as exc:
        print(f"Go2SportAction encountered an error: {exc}")
    finally:
        if node is not None:
            node.destroy_node()
        rclpy.shutdown()


if __name__ == "__main__":
    main()
