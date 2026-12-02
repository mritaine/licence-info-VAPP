#include "armstrong_numbers.h"
#include <string>

namespace armstrong_numbers {

    bool is_armstrong_number(int num){
        std::string to_string = std::to_string(num);
        int length = to_string.length();
        int armstronged = 0;
        for (int i = 0; i < length; i++){
            armstronged += pow((to_string[i]-'0'),length);
        }
        return armstronged == num;
    }

}
